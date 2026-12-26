#![no_std]
//! Single-asset SEP-41 treasury. Deployed on Stellar Testnet; evidence is in docs/progress.md.

use soroban_sdk::{
    Address, Env, Vec, contract, contracterror, contractevent, contractimpl, contracttype,
    panic_with_error, token,
};
use stellar_access::ownable::{self, Ownable};
use stellar_contract_utils::pausable::{self, Pausable};

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Policy {
    // Ownable permits permanent renunciation.
    pub owner: Option<Address>,
    pub asset: Address,
    pub operator: Address,
    pub transaction_cap: i128,
    pub daily_cap: i128,
    pub allowlist: Vec<Address>,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct DailySpend {
    pub day: u64,
    pub spent: i128,
}

#[contracttype]
enum Key {
    Asset,
    Operator,
    TransactionCap,
    DailyCap,
    Allowlist,
    Daily,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    BadLimits = 1,
    BadAmount = 2,
    NotOwner = 3,
    Paused = 4,
    // Reserved. Missing operator authorization fails at the Soroban host.
    NotOperator = 5,
    ProviderNotAllowed = 6,
    OverTransactionCap = 7,
    OverDailyCap = 8,
    TransferFailed = 9,
    InvalidDay = 10,
}

#[contractevent]
pub struct Deposit {
    #[topic]
    pub from: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Paid {
    #[topic]
    pub provider: Address,
    pub amount: i128,
    pub day: u64,
    pub spent: i128,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
pub struct PolicyChanged {
    pub transaction_cap: i128,
    pub daily_cap: i128,
    pub allowlist: Vec<Address>,
}

#[contractevent]
pub struct OperatorChanged {
    #[topic]
    pub operator: Address,
}

#[contract]
pub struct PolicyVault;

fn save_policy(
    e: &Env,
    transaction_cap: i128,
    daily_cap: i128,
    allowlist: Vec<Address>,
) -> Result<(), Error> {
    if transaction_cap <= 0 || daily_cap < transaction_cap {
        return Err(Error::BadLimits);
    }
    let storage = e.storage().instance();
    storage.set(&Key::TransactionCap, &transaction_cap);
    storage.set(&Key::DailyCap, &daily_cap);
    storage.set(&Key::Allowlist, &allowlist);
    PolicyChanged {
        transaction_cap,
        daily_cap,
        allowlist,
    }
    .publish(e);
    Ok(())
}

fn transfer(e: &Env, from: &Address, to: &Address, amount: i128) -> Result<(), Error> {
    // A token may accept a self-transfer without moving any funds.
    if from == to {
        return Err(Error::TransferFailed);
    }
    let asset = e.storage().instance().get(&Key::Asset).unwrap();
    match token::Client::new(e, &asset).try_transfer(from, to, &amount) {
        Ok(Ok(())) => Ok(()),
        _ => Err(Error::TransferFailed),
    }
}

#[contractimpl]
impl PolicyVault {
    pub fn __constructor(
        e: Env,
        owner: Address,
        asset: Address,
        operator: Address,
        transaction_cap: i128,
        daily_cap: i128,
        allowlist: Vec<Address>,
    ) -> Result<(), Error> {
        save_policy(&e, transaction_cap, daily_cap, allowlist)?;
        ownable::set_owner(&e, &owner);
        let storage = e.storage().instance();
        storage.set(&Key::Asset, &asset);
        storage.set(&Key::Operator, &operator);
        Ok(())
    }

    /// Depositors can top up even when operator payments are paused.
    pub fn deposit(e: Env, from: Address, amount: i128) -> Result<(), Error> {
        from.require_auth();
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        transfer(&e, &from, &e.current_contract_address(), amount)?;
        Deposit { from, amount }.publish(&e);
        Ok(())
    }

    /// The signed day must match the UTC day of the ledger that executes pay.
    pub fn pay(e: Env, provider: Address, amount: i128, day: u64) -> Result<DailySpend, Error> {
        let storage = e.storage().instance();
        let operator: Address = storage.get(&Key::Operator).unwrap();
        operator.require_auth();
        if pausable::paused(&e) {
            return Err(Error::Paused);
        }
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        if amount > storage.get::<_, i128>(&Key::TransactionCap).unwrap() {
            return Err(Error::OverTransactionCap);
        }
        let allowlist: Vec<Address> = storage.get(&Key::Allowlist).unwrap();
        if !allowlist.contains(&provider) {
            return Err(Error::ProviderNotAllowed);
        }
        if day != e.ledger().timestamp() / 86_400 {
            return Err(Error::InvalidDay);
        }
        let prior = Self::daily(e.clone())
            .filter(|bucket| bucket.day == day)
            .map_or(0, |bucket| bucket.spent);
        let spent = prior.checked_add(amount).ok_or(Error::OverDailyCap)?;
        if spent > storage.get::<_, i128>(&Key::DailyCap).unwrap() {
            return Err(Error::OverDailyCap);
        }

        let bucket = DailySpend { day, spent };
        storage.set(&Key::Daily, &bucket);
        // Returning a contract error reverts the bucket write along with the transfer.
        transfer(&e, &e.current_contract_address(), &provider, amount)?;
        Paid {
            provider,
            amount,
            day,
            spent,
        }
        .publish(&e);
        Ok(bucket)
    }

    /// Emergency withdrawals remain available to the owner while paused.
    pub fn withdraw(e: Env, to: Address, amount: i128) -> Result<(), Error> {
        ownable::enforce_owner_auth(&e);
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        transfer(&e, &e.current_contract_address(), &to, amount)?;
        Withdrawn { to, amount }.publish(&e);
        Ok(())
    }

    pub fn set_policy(
        e: Env,
        transaction_cap: i128,
        daily_cap: i128,
        allowlist: Vec<Address>,
    ) -> Result<(), Error> {
        ownable::enforce_owner_auth(&e);
        save_policy(&e, transaction_cap, daily_cap, allowlist)
    }

    pub fn set_operator(e: Env, operator: Address) {
        ownable::enforce_owner_auth(&e);
        e.storage().instance().set(&Key::Operator, &operator);
        OperatorChanged { operator }.publish(&e);
    }

    /// Alias for OpenZeppelin's get_owner.
    pub fn owner(e: Env) -> Option<Address> {
        ownable::get_owner(&e)
    }

    pub fn policy(e: Env) -> Policy {
        let storage = e.storage().instance();
        Policy {
            owner: ownable::get_owner(&e),
            asset: storage.get(&Key::Asset).unwrap(),
            operator: storage.get(&Key::Operator).unwrap(),
            transaction_cap: storage.get(&Key::TransactionCap).unwrap(),
            daily_cap: storage.get(&Key::DailyCap).unwrap(),
            allowlist: storage.get(&Key::Allowlist).unwrap(),
        }
    }

    pub fn daily(e: Env) -> Option<DailySpend> {
        e.storage().instance().get(&Key::Daily)
    }
}

#[contractimpl(contracttrait)]
impl Ownable for PolicyVault {}

fn check_caller(e: &Env, caller: Address) {
    if ownable::enforce_owner_auth(e) != caller {
        panic_with_error!(e, Error::NotOwner);
    }
}

#[contractimpl(contracttrait)]
impl Pausable for PolicyVault {
    fn pause(e: &Env, caller: Address) {
        check_caller(e, caller);
        pausable::pause(e);
    }

    fn unpause(e: &Env, caller: Address) {
        check_caller(e, caller);
        pausable::unpause(e);
    }
}

#[cfg(test)]
mod tests;
