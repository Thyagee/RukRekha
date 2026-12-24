//// How a planting certificate gets its on-chain name.

use aiken/crypto.{blake2b_256}
use aiken/primitive/bytearray
use cardano/transaction.{OutputReference}

/// The name commits to two things at once:
/// - the record hash, so a certificate cannot be re-pointed at another planting;
/// - an output that the minting transaction spends, so the name can never be
///   produced a second time.
///
/// Layout before hashing: transaction id (32 bytes), output index (2 bytes, big
/// endian), record hash (32 bytes). `src/lib/cardano/certificate.ts` mirrors it.
pub fn certificate_name(
  seed: OutputReference,
  record_hash: ByteArray,
) -> ByteArray {
  seed.transaction_id
    |> bytearray.concat(bytearray.from_int_big_endian(seed.output_index, 2))
    |> bytearray.concat(record_hash)
    |> blake2b_256
}

test certificate_name_matches_the_server() {
  // The same vector is asserted in tests/unit/certificate.test.ts
  let seed = OutputReference {
    transaction_id: #"0101010101010101010101010101010101010101010101010101010101010101",
    output_index: 258,
  }
  let record_hash = #"0202020202020202020202020202020202020202020202020202020202020202"
  certificate_name(seed, record_hash) == blake2b_256(
    #"010101010101010101010101010101010101010101010101010101010101010101020202020202020202020202020202020202020202020202020202020202020202",
  )
}
