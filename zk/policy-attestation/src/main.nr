use keccak256::keccak256;

type Address = [u8; 56];
type Digest = [u8; 32];

// Two big-endian halves preserve all 256 bits without reducing modulo the field.
fn pack(hash: Digest) -> [u128; 2] {
    let mut halves = [0; 2];
    for i in 0..2 {
        for j in 0..16 {
            halves[i] = halves[i] * 256 + (hash[16 * i + j] as u128);
        }
    }
    halves
}

fn node(left: Digest, right: Digest) -> Digest {
    let mut pair = [0; 64];
    for i in 0..32 {
        pair[i] = left[i];
        pair[i + 32] = right[i];
    }
    keccak256(pair, 64)
}

fn root(allowlist: [Address; 4]) -> [u128; 2] {
    let leaves = allowlist.map(|address| keccak256(address, 56));
    pack(node(node(leaves[0], leaves[1]), node(leaves[2], leaves[3])))
}

fn commitment(amounts: [u64; 4], providers: [Address; 4], salt: Digest) -> [u128; 2] {
    let mut message = [0; 288];
    for i in 0..4 {
        let amount: [u8; 8] = (amounts[i] as Field).to_be_bytes();
        for j in 0..8 {
            message[8 * i + j] = amount[j];
        }
        for j in 0..56 {
            message[32 + 56 * i + j] = providers[i][j];
        }
    }
    for i in 0..32 {
        message[256 + i] = salt[i];
    }
    pack(keccak256(message, 288))
}

fn main(
    tx_cap: pub u64,
    day_cap: pub u64,
    allowlist_root: pub [u128; 2],
    receipts_commitment: pub [u128; 2],
    amounts: [u64; 4],
    allowlist: [Address; 4],
    indices: [u8; 4],
    salt: Digest,
) {
    assert(tx_cap > 0 & day_cap >= tx_cap, "invalid caps");
    let mut total: u128 = 0;
    let mut providers = [[0; 56]; 4];
    for i in 0..4 {
        assert(amounts[i] > 0 & amounts[i] <= tx_cap, "invalid amount");
        total += amounts[i] as u128;
        assert(indices[i] < 4, "invalid provider index");
        providers[i] = allowlist[indices[i] as u32];
    }
    assert(total <= day_cap as u128, "daily cap exceeded");
    assert(root(allowlist) == allowlist_root, "wrong allowlist");
    assert(commitment(amounts, providers, salt) == receipts_commitment, "wrong commitment");
}

mod tests;
