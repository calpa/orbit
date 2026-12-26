use super::*;
use soroban_sdk::{
    IntoVal, Val,
    events::Event,
    testutils::{Address as _, Events, Ledger, MockAuth, MockAuthInvoke},
};

struct Fixture {
    env: Env,
    vault: PolicyVaultClient<'static>,
    token: token::Client<'static>,
    owner: Address,
    operator: Address,
    provider: Address,
}

impl Fixture {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(86_400);
        let owner = Address::generate(&env);
        let operator = Address::generate(&env);
        let provider = Address::generate(&env);
        let asset = env
            .register_stellar_asset_contract_v2(Address::generate(&env))
            .address();
        token::StellarAssetClient::new(&env, &asset).mint(&owner, &100);
        let token = token::Client::new(&env, &asset);
        let allowlist = Vec::from_array(&env, [provider.clone()]);
        let id = env.register(
            PolicyVault,
            (&owner, &asset, &operator, 25_i128, 30_i128, &allowlist),
        );
        let vault = PolicyVaultClient::new(&env, &id);
        Self {
            env,
            vault,
            token,
            owner,
            operator,
            provider,
        }
    }

    fn signed_by(&self, address: &Address, fn_name: &str, args: Vec<Val>) {
        self.env.mock_auths(&[MockAuth {
            address,
            invoke: &MockAuthInvoke {
                contract: &self.vault.address,
                fn_name,
                args,
                sub_invokes: &[],
            },
        }]);
    }

    fn event(&self, expected: impl Event) {
        assert_eq!(
            self.env
                .events()
                .all()
                .filter_by_contract(&self.vault.address)
                .events(),
            &[expected.to_xdr(&self.env, &self.vault.address)]
        );
    }
}

#[test]
fn lifecycle_and_utc_rollover() {
    let f = Fixture::new();
    let v = &f.vault;
    assert_eq!(
        v.policy(),
        Policy {
            owner: Some(f.owner.clone()),
            asset: f.token.address.clone(),
            operator: f.operator.clone(),
            transaction_cap: 25,
            daily_cap: 30,
            allowlist: Vec::from_array(&f.env, [f.provider.clone()]),
        }
    );
    assert_eq!(v.daily(), None);
    assert!(!v.paused());
    v.deposit(&f.owner, &100);
    assert_eq!(f.env.auths()[0].0, f.owner);
    f.event(Deposit {
        from: f.owner.clone(),
        amount: 100,
    });
    assert_eq!(f.token.balance(&f.owner), 0);
    let first = v.pay(&f.provider, &10, &1);
    assert_eq!(f.env.auths()[0].0, f.operator);
    f.event(Paid {
        provider: f.provider.clone(),
        amount: 10,
        day: 1,
        spent: 10,
    });
    assert_eq!(first, DailySpend { day: 1, spent: 10 });
    assert_eq!(v.daily(), Some(first));
    assert_eq!(f.token.balance(&v.address), 90);
    assert_eq!(f.token.balance(&f.provider), 10);
    assert_eq!(v.pay(&f.provider, &15, &1).spent, 25);
    assert_eq!(
        v.try_pay(&f.provider, &10, &1),
        Err(Ok(Error::OverDailyCap))
    );
    f.env.ledger().set_timestamp(172_799);
    for forged_day in [0, 2, u64::MAX] {
        assert_eq!(
            v.try_pay(&f.provider, &10, &forged_day),
            Err(Ok(Error::InvalidDay))
        );
    }
    assert_eq!(v.daily(), Some(DailySpend { day: 1, spent: 25 }));
    f.env.ledger().set_timestamp(172_800);
    assert_eq!(
        v.pay(&f.provider, &10, &2),
        DailySpend { day: 2, spent: 10 }
    );
    assert_eq!(f.token.balance(&v.address), 65);
    assert_eq!(f.token.balance(&f.provider), 35);
}

#[test]
fn payment_rejections_and_amount_checks() {
    let f = Fixture::new();
    let v = &f.vault;
    v.deposit(&f.owner, &50);
    f.signed_by(
        &f.owner,
        "pay",
        (&f.provider, 10_i128, 1_u64).into_val(&f.env),
    );
    assert!(v.try_pay(&f.provider, &10, &1).is_err());
    f.signed_by(&f.operator, "deposit", (&f.owner, 1_i128).into_val(&f.env));
    assert!(v.try_deposit(&f.owner, &1).is_err());
    f.env.mock_all_auths();
    for amount in [0, -1] {
        assert_eq!(v.try_deposit(&f.owner, &amount), Err(Ok(Error::BadAmount)));
        assert_eq!(v.try_withdraw(&f.owner, &amount), Err(Ok(Error::BadAmount)));
        assert_eq!(
            v.try_pay(&f.provider, &amount, &1),
            Err(Ok(Error::BadAmount))
        );
    }
    assert_eq!(
        v.try_pay(&f.owner, &1, &1),
        Err(Ok(Error::ProviderNotAllowed))
    );
    assert_eq!(
        v.try_pay(&f.provider, &26, &1),
        Err(Ok(Error::OverTransactionCap))
    );
    assert_eq!(v.daily(), None);
    assert_eq!(f.token.balance(&v.address), 50);
    assert_eq!(f.token.balance(&f.provider), 0);
}

#[test]
fn transfer_failures_revert_balances_and_bucket_even_on_rollover() {
    let f = Fixture::new();
    let v = &f.vault;
    assert_eq!(
        v.try_deposit(&f.owner, &101),
        Err(Ok(Error::TransferFailed))
    );
    assert_eq!(
        v.try_pay(&f.provider, &1, &1),
        Err(Ok(Error::TransferFailed))
    );
    assert_eq!(v.daily(), None);
    v.deposit(&f.owner, &15);
    let before = v.pay(&f.provider, &10, &1);
    for day in [1, 2] {
        f.env.ledger().set_timestamp(day * 86_400);
        assert_eq!(
            v.try_pay(&f.provider, &6, &day),
            Err(Ok(Error::TransferFailed))
        );
        assert_eq!(v.daily(), Some(before.clone()));
    }
    assert_eq!(v.try_withdraw(&f.owner, &6), Err(Ok(Error::TransferFailed)));
    assert_eq!(
        v.try_withdraw(&v.address, &1),
        Err(Ok(Error::TransferFailed))
    );
    assert_eq!(f.token.balance(&v.address), 5);
    assert_eq!(f.token.balance(&f.owner), 85);
    assert_eq!(f.token.balance(&f.provider), 10);
}

#[test]
fn pause_only_stops_operator_spending() {
    let f = Fixture::new();
    let v = &f.vault;
    v.pause(&f.owner);
    assert!(v.paused());
    v.deposit(&f.owner, &100);
    assert_eq!(v.try_pay(&f.provider, &1, &1), Err(Ok(Error::Paused)));
    assert_eq!(v.daily(), None);
    v.withdraw(&f.owner, &60);
    f.event(Withdrawn {
        to: f.owner.clone(),
        amount: 60,
    });
    assert_eq!(f.token.balance(&f.owner), 60);
    assert_eq!(f.token.balance(&v.address), 40);
    f.signed_by(&f.operator, "unpause", (&f.owner,).into_val(&f.env));
    assert!(v.try_unpause(&f.owner).is_err());
    f.env.mock_all_auths();
    assert!(v.paused());
    v.unpause(&f.owner);
    assert!(!v.paused());
    assert_eq!(v.pay(&f.provider, &25, &1).spent, 25);
}

#[test]
fn operator_cannot_administer_the_vault() {
    let f = Fixture::new();
    let v = &f.vault;
    v.deposit(&f.owner, &10);
    let before = v.policy();
    let list = Vec::new(&f.env);
    f.signed_by(
        &f.operator,
        "set_policy",
        (1_i128, 1_i128, &list).into_val(&f.env),
    );
    assert!(v.try_set_policy(&1, &1, &list).is_err());
    f.signed_by(&f.operator, "set_operator", (&f.provider,).into_val(&f.env));
    assert!(v.try_set_operator(&f.provider).is_err());
    f.signed_by(&f.operator, "pause", (&f.owner,).into_val(&f.env));
    assert!(v.try_pause(&f.owner).is_err());
    f.signed_by(
        &f.operator,
        "withdraw",
        (&f.operator, 10_i128).into_val(&f.env),
    );
    assert!(v.try_withdraw(&f.operator, &10).is_err());
    f.signed_by(
        &f.operator,
        "transfer_ownership",
        (&f.operator, 100_u32).into_val(&f.env),
    );
    assert!(v.try_transfer_ownership(&f.operator, &100).is_err());
    f.env.mock_all_auths();
    assert!(v.try_pause(&f.operator).is_err());
    assert!(!v.paused());
    assert_eq!(v.policy(), before);
    assert_eq!(f.token.balance(&v.address), 10);
}

#[test]
fn policy_and_operator_rotation_preserve_spend() {
    let f = Fixture::new();
    let v = &f.vault;
    v.deposit(&f.owner, &100);
    v.pay(&f.provider, &10, &1);
    let before = v.policy();
    let replacement = Address::generate(&f.env);
    let list = Vec::from_array(&f.env, [replacement.clone()]);
    for (tx, daily) in [(0, 30), (-1, 30), (31, 30)] {
        assert_eq!(
            v.try_set_policy(&tx, &daily, &list),
            Err(Ok(Error::BadLimits))
        );
    }
    assert_eq!(v.policy(), before);
    v.set_policy(&15, &25, &list);
    f.event(PolicyChanged {
        transaction_cap: 15,
        daily_cap: 25,
        allowlist: list.clone(),
    });
    assert_eq!(v.policy().allowlist, list);
    assert_eq!(
        v.try_pay(&f.provider, &1, &1),
        Err(Ok(Error::ProviderNotAllowed))
    );
    assert_eq!(
        v.try_pay(&replacement, &16, &1),
        Err(Ok(Error::OverTransactionCap))
    );
    let new_operator = Address::generate(&f.env);
    v.set_operator(&new_operator);
    f.event(OperatorChanged {
        operator: new_operator.clone(),
    });
    assert_eq!(v.policy().operator, new_operator);
    let args = (&replacement, 15_i128, 1_u64).into_val(&f.env);
    f.signed_by(&f.operator, "pay", args);
    assert!(v.try_pay(&replacement, &15, &1).is_err());
    f.signed_by(
        &new_operator,
        "pay",
        (&replacement, 15_i128, 1_u64).into_val(&f.env),
    );
    assert_eq!(v.pay(&replacement, &15, &1).spent, 25);
    f.env.mock_all_auths();
    assert_eq!(
        v.try_pay(&replacement, &1, &1),
        Err(Ok(Error::OverDailyCap))
    );
    assert_eq!(f.token.balance(&replacement), 15);
}

#[test]
fn ownership_changes_only_on_acceptance() {
    let f = Fixture::new();
    let v = &f.vault;
    v.deposit(&f.owner, &100);
    let next = Address::generate(&f.env);
    let list = Vec::new(&f.env);
    v.transfer_ownership(&next, &100);
    assert_eq!(v.owner(), Some(f.owner.clone()));
    f.signed_by(&f.owner, "accept_ownership", Vec::new(&f.env));
    assert!(v.try_accept_ownership().is_err());
    f.signed_by(&next, "accept_ownership", Vec::new(&f.env));
    v.accept_ownership();
    assert_eq!(v.owner(), Some(next.clone()));
    assert_eq!(v.get_owner(), v.owner());
    assert_eq!(v.policy().owner, v.owner());
    for owner in [&f.owner, &next] {
        let authorized = owner == &next;
        f.signed_by(
            owner,
            "set_policy",
            (1_i128, 1_i128, &list).into_val(&f.env),
        );
        assert_eq!(v.try_set_policy(&1, &1, &list).is_ok(), authorized);
        f.signed_by(owner, "withdraw", (&next, 100_i128).into_val(&f.env));
        assert_eq!(v.try_withdraw(&next, &100).is_ok(), authorized);
    }
    assert_eq!(v.policy().daily_cap, 1);
    assert_eq!(f.token.balance(&next), 100);
    assert_eq!(f.token.balance(&v.address), 0);
}

#[test]
#[should_panic(expected = "Error(Contract, #1)")]
fn constructor_rejects_daily_cap_below_transaction_cap() {
    let env = Env::default();
    env.register(
        PolicyVault,
        (
            Address::generate(&env),
            Address::generate(&env),
            Address::generate(&env),
            2_i128,
            1_i128,
            Vec::<Address>::new(&env),
        ),
    );
}

#[test]
fn renunciation_permanently_removes_admin_rights() {
    let f = Fixture::new();
    let v = &f.vault;
    v.renounce_ownership();
    assert_eq!(v.owner(), None);
    assert_eq!(v.policy().owner, None);
    assert!(v.try_set_operator(&f.owner).is_err());
    assert!(v.try_pause(&f.owner).is_err());
    assert!(v.try_withdraw(&f.owner, &1).is_err());
}

#[test]
fn overflowing_spend_is_rejected_before_transfer() {
    let f = Fixture::new();
    let v = &f.vault;
    v.deposit(&f.owner, &10);
    v.set_policy(&i128::MAX, &i128::MAX, &v.policy().allowlist);
    let before = v.pay(&f.provider, &1, &1);
    assert_eq!(
        v.try_pay(&f.provider, &i128::MAX, &1),
        Err(Ok(Error::OverDailyCap))
    );
    assert_eq!(v.daily(), Some(before));
    assert_eq!(f.token.balance(&v.address), 9);
}
