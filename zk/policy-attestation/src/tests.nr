use super::{commitment, main, root};

global LIST: [[u8; 56]; 4] = [[1; 56], [2; 56], [3; 56], [4; 56]];
global SALT: [u8; 32] = [5; 32];
global AMOUNTS: [u64; 4] = [1, 2, 3, 4];
global INDICES: [u8; 4] = [0, 1, 2, 3];

#[test]
fn exact_caps() {
    main(
        4,
        10,
        root(LIST),
        commitment(AMOUNTS, LIST, SALT),
        AMOUNTS,
        LIST,
        INDICES,
        SALT,
    );
}

#[test(should_fail_with = "invalid amount")]
fn over_transaction_cap() {
    main(
        3,
        10,
        root(LIST),
        commitment(AMOUNTS, LIST, SALT),
        AMOUNTS,
        LIST,
        INDICES,
        SALT,
    );
}

#[test(should_fail_with = "daily cap exceeded")]
fn over_day_cap() {
    main(
        4,
        9,
        root(LIST),
        commitment(AMOUNTS, LIST, SALT),
        AMOUNTS,
        LIST,
        INDICES,
        SALT,
    );
}

#[test(should_fail_with = "daily cap exceeded")]
fn no_wraparound() {
    let max: u64 = 18446744073709551615;
    main(
        max,
        max,
        root(LIST),
        commitment([max; 4], LIST, SALT),
        [max; 4],
        LIST,
        INDICES,
        SALT,
    );
}

#[test(should_fail_with = "invalid provider index")]
fn outside_tree() {
    main(
        4,
        10,
        root(LIST),
        commitment(AMOUNTS, LIST, SALT),
        AMOUNTS,
        LIST,
        [0, 1, 2, 4],
        SALT,
    );
}

#[test(should_fail_with = "wrong allowlist")]
fn substituted_leaf() {
    let mut other = LIST;
    other[0] = [7; 56];
    main(
        4,
        10,
        root(LIST),
        commitment(AMOUNTS, other, SALT),
        AMOUNTS,
        other,
        INDICES,
        SALT,
    );
}

#[test(should_fail_with = "wrong commitment")]
fn changed_provider() {
    main(
        4,
        10,
        root(LIST),
        commitment(AMOUNTS, LIST, SALT),
        AMOUNTS,
        LIST,
        [0, 1, 2, 2],
        SALT,
    );
}

#[test(should_fail_with = "wrong commitment")]
fn changed_amount() {
    main(
        4,
        10,
        root(LIST),
        commitment(AMOUNTS, LIST, SALT),
        [1, 2, 3, 3],
        LIST,
        INDICES,
        SALT,
    );
}

#[test(should_fail_with = "wrong commitment")]
fn changed_salt() {
    main(
        4,
        10,
        root(LIST),
        commitment(AMOUNTS, LIST, SALT),
        AMOUNTS,
        LIST,
        INDICES,
        [6; 32],
    );
}
