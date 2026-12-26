#![no_std]
use soroban_sdk::{
    Address, BytesN, Env, contract, contracterror, contractevent, contractimpl, contracttype, token,
};
type Hash = BytesN<32>;

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum State {
    Funded,
    Delivered,
    Released,
    Refunded,
}
#[contracttype]
#[derive(Clone)]
pub struct Task {
    pub buyer: Address,
    pub provider: Address,
    pub asset: Address,
    pub amount: i128,
    pub terms: Hash,
    pub delivery: Option<Hash>,
    pub due: u64,
    pub review: u64,
    pub state: State,
}
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    WrongState = 2,
    NotParty = 3,
    BadAmount = 4,
    DeadlineNotReached = 5,
    IdAlreadyUsed = 6,
    BadDeadlines = 7,
    DeadlinePassed = 8,
    SameParty = 9,
}

#[contractevent]
pub struct Transition {
    #[topic]
    pub id: Hash,
    pub state: State,
}

#[contract]
pub struct Escrow;
fn load(env: &Env, id: &Hash) -> Result<Task, Error> {
    env.storage().persistent().get(id).ok_or(Error::NotFound)
}
fn save(env: &Env, id: &Hash, task: &Task) {
    env.storage().persistent().set(id, task);
    Transition {
        id: id.clone(),
        state: task.state.clone(),
    }
    .publish(env);
}
#[contractimpl]
impl Escrow {
    #[allow(
        clippy::too_many_arguments,
        clippy::needless_borrow,
        clippy::needless_borrows_for_generic_args
    )]
    pub fn fund(
        env: Env,
        id: Hash,
        buyer: Address,
        provider: Address,
        asset: Address,
        amount: i128,
        terms: Hash,
        due: u64,
        review: u64,
    ) -> Result<(), Error> {
        buyer.require_auth();
        if buyer == provider {
            return Err(Error::SameParty);
        }
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        if env.ledger().timestamp() >= due {
            return Err(Error::DeadlinePassed);
        }
        if due >= review {
            return Err(Error::BadDeadlines);
        }
        if env.storage().persistent().has(&id) {
            return Err(Error::IdAlreadyUsed);
        }
        // Token failure rolls the state and event back with the transfer.
        let task = Task {
            buyer,
            provider,
            asset,
            amount,
            terms,
            delivery: None,
            due,
            review,
            state: State::Funded,
        };
        save(&env, &id, &task);
        token::Client::new(&env, &task.asset).transfer(
            &task.buyer,
            &env.current_contract_address(),
            &amount,
        );
        Ok(())
    }
    pub fn deliver(env: Env, id: Hash, delivery: Hash, actor: Address) -> Result<(), Error> {
        let mut task = load(&env, &id)?;
        if actor != task.provider {
            return Err(Error::NotParty);
        }
        actor.require_auth();
        if task.state != State::Funded {
            return Err(Error::WrongState);
        }
        if env.ledger().timestamp() >= task.due {
            return Err(Error::DeadlinePassed);
        }
        task.delivery = Some(delivery);
        task.state = State::Delivered;
        save(&env, &id, &task);
        Ok(())
    }
    pub fn accept(env: Env, id: Hash, actor: Address) -> Result<(), Error> {
        let mut task = load(&env, &id)?;
        if actor != task.buyer {
            return Err(Error::NotParty);
        }
        actor.require_auth();
        if task.state != State::Delivered {
            return Err(Error::WrongState);
        }
        if env.ledger().timestamp() >= task.review {
            return Err(Error::DeadlinePassed);
        }
        task.state = State::Released;
        save(&env, &id, &task);
        token::Client::new(&env, &task.asset).transfer(
            &env.current_contract_address(),
            &task.provider,
            &task.amount,
        );
        Ok(())
    }
    pub fn refund(env: Env, id: Hash, actor: Address) -> Result<(), Error> {
        let mut task = load(&env, &id)?;
        if actor != task.buyer {
            return Err(Error::NotParty);
        }
        actor.require_auth();
        // Delivery replaces the work deadline with the buyer's review window.
        let deadline = match task.state {
            State::Funded => task.due,
            State::Delivered => task.review,
            _ => return Err(Error::WrongState),
        };
        if env.ledger().timestamp() < deadline {
            return Err(Error::DeadlineNotReached);
        }
        task.state = State::Refunded;
        save(&env, &id, &task);
        token::Client::new(&env, &task.asset).transfer(
            &env.current_contract_address(),
            &task.buyer,
            &task.amount,
        );
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke};
    use soroban_sdk::{IntoVal, Val, Vec};
    use soroban_sdk::{events::Event, testutils::Events};
    #[test]
    fn lifecycle() {
        for mode in 0..3 {
            let env = Env::default();
            env.mock_all_auths();
            let buyer = Address::generate(&env);
            let provider = Address::generate(&env);
            let asset = env
                .register_stellar_asset_contract_v2(Address::generate(&env))
                .address();
            token::StellarAssetClient::new(&env, &asset).mint(&buyer, &100);
            let balances = token::Client::new(&env, &asset);
            let client = EscrowClient::new(&env, &env.register(Escrow, ()));
            let id = Hash::from_array(&env, &[1; 32]);
            let event = |state| {
                let expected = Transition {
                    id: id.clone(),
                    state,
                }
                .to_xdr(&env, &client.address);
                assert_eq!(
                    env.events()
                        .all()
                        .filter_by_contract(&client.address)
                        .events(),
                    &[expected]
                );
            };
            let wrong = |address: &Address, fn_name: &str, args: Vec<Val>| {
                env.mock_auths(&[MockAuth {
                    address,
                    invoke: &MockAuthInvoke {
                        contract: &client.address,
                        fn_name,
                        args,
                        sub_invokes: &[],
                    },
                }]);
            };
            let fund = |n, d, r| client.try_fund(&id, &buyer, &provider, &asset, &n, &id, &d, &r);
            assert_eq!(client.try_accept(&id, &buyer), Err(Ok(Error::NotFound)));
            assert_eq!(
                client.try_fund(&id, &buyer, &buyer, &asset, &1, &id, &10, &20),
                Err(Ok(Error::SameParty))
            );
            assert_eq!(fund(0, 10, 20), Err(Ok(Error::BadAmount)));
            env.ledger().set_timestamp(2);
            assert_eq!(fund(1, 1, 20), Err(Ok(Error::DeadlinePassed)));
            assert_eq!(fund(1, 2, 20), Err(Ok(Error::DeadlinePassed)));
            assert_eq!(fund(1, 10, 10), Err(Ok(Error::BadDeadlines)));
            assert_eq!(fund(1, 11, 10), Err(Ok(Error::BadDeadlines)));
            wrong(
                &provider,
                "fund",
                (&id, &buyer, &provider, &asset, 50_i128, &id, 10_u64, 20_u64).into_val(&env),
            );
            assert!(fund(50, 10, 20).is_err());
            env.mock_all_auths();
            assert!(fund(101, 10, 20).is_err());
            assert!(fund(50, 10, 20).is_ok());
            event(State::Funded);
            assert_eq!(env.auths()[0].0, buyer);
            assert_eq!(fund(50, 10, 20), Err(Ok(Error::IdAlreadyUsed)));
            assert_eq!(
                client.try_deliver(&id, &id, &buyer),
                Err(Ok(Error::NotParty))
            );
            assert_eq!(client.try_refund(&id, &provider), Err(Ok(Error::NotParty)));
            assert_eq!(client.try_accept(&id, &provider), Err(Ok(Error::NotParty)));
            assert_eq!(balances.balance(&client.address), 50);
            assert_eq!(client.try_accept(&id, &buyer), Err(Ok(Error::WrongState)));
            env.ledger().set_timestamp(9);
            assert_eq!(
                client.try_refund(&id, &buyer),
                Err(Ok(Error::DeadlineNotReached))
            );
            if mode == 0 {
                env.ledger().set_timestamp(10);
                assert_eq!(
                    client.try_deliver(&id, &id, &provider),
                    Err(Ok(Error::DeadlinePassed))
                );
            } else {
                wrong(&buyer, "deliver", (&id, &id, &provider).into_val(&env));
                assert!(client.try_deliver(&id, &id, &provider).is_err());
                env.mock_all_auths();
                let delivery = Hash::from_array(&env, &[2; 32]);
                client.deliver(&id, &delivery, &provider);
                event(State::Delivered);
                assert_eq!(env.auths()[0].0, provider);
                let stored = env.as_contract(&client.address, || load(&env, &id).unwrap());
                assert_eq!(stored.state, State::Delivered);
                assert_eq!(stored.delivery, Some(delivery));
                assert_eq!(stored.terms, id);
                assert_eq!(stored.provider, provider);
                assert_eq!(stored.buyer, buyer);
                assert_eq!(stored.asset, asset);
                assert_eq!(stored.amount, 50);
                assert_eq!((stored.due, stored.review), (10, 20));
                assert!(client.try_deliver(&id, &id, &provider).is_err());
                env.ledger().set_timestamp(19);
                assert!(client.try_refund(&id, &buyer).is_err());
                wrong(&provider, "accept", (&id, &buyer).into_val(&env));
                assert!(client.try_accept(&id, &buyer).is_err());
                env.mock_all_auths();
                if mode == 1 {
                    client.accept(&id, &buyer);
                    event(State::Released);
                    assert_eq!(env.auths()[0].0, buyer);
                }
                env.ledger().set_timestamp(20);
                assert!(client.try_accept(&id, &buyer).is_err());
            }
            if mode == 1 {
                // Another task supplies enough liquidity for an erroneous second payout.
                let other = Hash::from_array(&env, &[3; 32]);
                client.fund(&other, &buyer, &provider, &asset, &50, &id, &30, &40);
                assert_eq!(balances.balance(&client.address), 50);
                assert_eq!(client.try_refund(&id, &buyer), Err(Ok(Error::WrongState)));
                assert_eq!(balances.balance(&client.address), 50);
                assert_eq!(balances.balance(&buyer), 0);
                assert_eq!(balances.balance(&provider), 50);
                env.ledger().set_timestamp(30);
                client.refund(&other, &buyer);
            } else {
                wrong(&provider, "refund", (&id, &buyer).into_val(&env));
                assert!(client.try_refund(&id, &buyer).is_err());
                env.mock_all_auths();
                client.refund(&id, &buyer);
                event(State::Refunded);
                assert_eq!(env.auths()[0].0, buyer);
            }
            assert_eq!(client.try_refund(&id, &buyer), Err(Ok(Error::WrongState)));
            assert!(client.try_accept(&id, &buyer).is_err());
            assert_eq!(balances.balance(&provider), if mode == 1 { 50 } else { 0 });
            assert_eq!(balances.balance(&buyer), if mode == 1 { 50 } else { 100 });
            assert_eq!(balances.balance(&client.address), 0);
        }
    }
}
