#![no_std]
use soroban_sdk::{
    Address, Env, Vec, contract, contracterror, contractevent, contractimpl, contracttype,
};

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Policy {
    pub owner: Address,
    pub transaction_cap: i128,
    pub daily_cap: i128,
    pub allowlist: Vec<Address>,
    pub stopped: bool,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct DailySpend {
    pub day: u64,
    pub spent: i128,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 1,
    AlreadyInitialized = 2,
    BadLimits = 3,
    Stopped = 4,
    OverTransactionCap = 5,
    OverDailyCap = 6,
    ProviderNotAllowed = 7,
    BadAmount = 8,
    NotOwner = 9,
}

#[contracttype]
enum DataKey {
    Policy,
    Daily,
}

#[contractevent]
pub struct SpendAuthorized {
    #[topic]
    pub owner: Address,
    pub provider: Address,
    pub amount: i128,
    pub day: u64,
    pub spent: i128,
}

#[contract]
pub struct SpendPolicy;

fn validate_limits(transaction_cap: i128, daily_cap: i128) -> Result<(), Error> {
    if transaction_cap <= 0 || daily_cap < transaction_cap {
        return Err(Error::BadLimits);
    }
    Ok(())
}

fn load(env: &Env) -> Result<Policy, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Policy)
        .ok_or(Error::NotInitialized)
}

fn save(env: &Env, policy: &Policy) {
    env.storage().persistent().set(&DataKey::Policy, policy);
}

#[contractimpl]
impl SpendPolicy {
    pub fn initialize(
        env: Env,
        owner: Address,
        transaction_cap: i128,
        daily_cap: i128,
        allowlist: Vec<Address>,
    ) -> Result<(), Error> {
        if env.storage().persistent().has(&DataKey::Policy) {
            return Err(Error::AlreadyInitialized);
        }
        owner.require_auth();
        validate_limits(transaction_cap, daily_cap)?;
        save(
            &env,
            &Policy {
                owner,
                transaction_cap,
                daily_cap,
                allowlist,
                stopped: false,
            },
        );
        Ok(())
    }

    pub fn policy(env: Env) -> Result<Policy, Error> {
        load(&env)
    }

    pub fn set_policy(
        env: Env,
        owner: Address,
        transaction_cap: i128,
        daily_cap: i128,
        allowlist: Vec<Address>,
    ) -> Result<(), Error> {
        owner.require_auth();
        let mut policy = load(&env)?;
        if policy.owner != owner {
            return Err(Error::NotOwner);
        }
        validate_limits(transaction_cap, daily_cap)?;
        policy.transaction_cap = transaction_cap;
        policy.daily_cap = daily_cap;
        policy.allowlist = allowlist;
        save(&env, &policy);
        Ok(())
    }

    pub fn set_stopped(env: Env, owner: Address, stopped: bool) -> Result<(), Error> {
        owner.require_auth();
        let mut policy = load(&env)?;
        if policy.owner != owner {
            return Err(Error::NotOwner);
        }
        policy.stopped = stopped;
        save(&env, &policy);
        Ok(())
    }

    pub fn authorize(
        env: Env,
        owner: Address,
        provider: Address,
        amount: i128,
        day: u64,
    ) -> Result<DailySpend, Error> {
        owner.require_auth();
        let policy = load(&env)?;
        if policy.owner != owner {
            return Err(Error::NotOwner);
        }
        if policy.stopped {
            return Err(Error::Stopped);
        }
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        if amount > policy.transaction_cap {
            return Err(Error::OverTransactionCap);
        }
        let mut allowed = false;
        for candidate in policy.allowlist.iter() {
            if candidate == provider {
                allowed = true;
                break;
            }
        }
        if !allowed {
            return Err(Error::ProviderNotAllowed);
        }
        let current: DailySpend = env
            .storage()
            .persistent()
            .get(&DataKey::Daily)
            .unwrap_or(DailySpend { day, spent: 0 });
        let mut daily = if current.day == day {
            current
        } else {
            DailySpend { day, spent: 0 }
        };
        let next = daily.spent.checked_add(amount).ok_or(Error::BadLimits)?;
        if next > policy.daily_cap {
            return Err(Error::OverDailyCap);
        }
        daily.spent = next;
        env.storage().persistent().set(&DataKey::Daily, &daily);
        SpendAuthorized {
            owner,
            provider,
            amount,
            day,
            spent: daily.spent,
        }
        .publish(&env);
        Ok(daily)
    }

    pub fn daily(env: Env) -> Option<DailySpend> {
        env.storage().persistent().get(&DataKey::Daily)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{Env, testutils::Address as _};

    fn setup() -> (Env, SpendPolicyClient<'static>, Address, Address, Address) {
        let env = Env::default();
        env.mock_all_auths();
        let owner = Address::generate(&env);
        let allowed = Address::generate(&env);
        let blocked = Address::generate(&env);
        let contract_id = env.register(SpendPolicy, ());
        let client = SpendPolicyClient::new(&env, &contract_id);
        let allowlist = Vec::from_array(&env, [allowed.clone()]);
        client.initialize(&owner, &10, &25, &allowlist);
        (env, client, owner, allowed, blocked)
    }

    #[test]
    fn policy_enforces_caps_allowlist_day_rollover_and_stop() {
        let (env, client, owner, allowed, blocked) = setup();
        assert_eq!(client.policy().owner, owner);
        let allowlist = Vec::from_array(&env, [allowed.clone()]);
        assert_eq!(
            client.try_initialize(&owner, &10, &25, &allowlist),
            Err(Ok(Error::AlreadyInitialized))
        );
        assert_eq!(
            client.try_authorize(&owner, &blocked, &1, &1),
            Err(Ok(Error::ProviderNotAllowed))
        );
        assert_eq!(
            client.try_authorize(&owner, &allowed, &11, &1),
            Err(Ok(Error::OverTransactionCap))
        );
        assert_eq!(
            client.try_authorize(&owner, &allowed, &0, &1),
            Err(Ok(Error::BadAmount))
        );
        let first = client.authorize(&owner, &allowed, &10, &1);
        assert_eq!((first.day, first.spent), (1, 10));
        let second = client.authorize(&owner, &allowed, &10, &1);
        assert_eq!((second.day, second.spent), (1, 20));
        assert_eq!(
            client.try_authorize(&owner, &allowed, &10, &1),
            Err(Ok(Error::OverDailyCap))
        );
        let next_day = client.authorize(&owner, &allowed, &10, &2);
        assert_eq!((next_day.day, next_day.spent), (2, 10));
        client.set_stopped(&owner, &true);
        assert_eq!(
            client.try_authorize(&owner, &allowed, &1, &3),
            Err(Ok(Error::Stopped))
        );
        client.set_stopped(&owner, &false);
        assert_eq!(client.daily().unwrap().spent, 10);
    }

    #[test]
    fn only_owner_can_change_policy_and_limits_are_validated() {
        let (env, client, owner, allowed, blocked) = setup();
        let allowlist = Vec::from_array(&env, [allowed.clone()]);
        assert_eq!(
            client.try_set_policy(&blocked, &10, &25, &allowlist),
            Err(Ok(Error::NotOwner))
        );
        assert_eq!(
            client.try_set_stopped(&blocked, &true),
            Err(Ok(Error::NotOwner))
        );
        assert_eq!(
            client.try_authorize(&blocked, &allowed, &1, &1),
            Err(Ok(Error::NotOwner))
        );
        assert_eq!(
            client.try_set_policy(&owner, &0, &25, &allowlist),
            Err(Ok(Error::BadLimits))
        );
        assert_eq!(
            client.try_set_policy(&owner, &10, &9, &allowlist),
            Err(Ok(Error::BadLimits))
        );
        let next_allowlist = Vec::from_array(&env, [blocked.clone()]);
        client.set_policy(&owner, &20, &40, &next_allowlist);
        assert_eq!(client.policy().transaction_cap, 20);
        assert_eq!(client.policy().daily_cap, 40);
        assert_eq!(
            client.try_authorize(&owner, &allowed, &1, &1),
            Err(Ok(Error::ProviderNotAllowed))
        );
        let result = client.authorize(&owner, &blocked, &20, &1);
        assert_eq!(result.spent, 20);
    }
}
