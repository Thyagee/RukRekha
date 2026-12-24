use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/primitive/bytearray
use cardano/address.{from_verification_key}
use cardano/assets.{PolicyId}
use cardano/transaction.{Input, NoDatum, Output, OutputReference, Transaction}
use rukrekha/certificate.{certificate_name}

pub type Action {
  /// Issue one certificate for one verified planting record.
  Certify { seed: OutputReference, record_hash: ByteArray }
  /// Destroy certificates. Whoever holds the token decides.
  Retire
}

/// Certificates are issued only by the verifier whose key hash is compiled into
/// the policy, one per transaction, under a name nobody can choose or repeat.
validator tree_record(verifier: VerificationKeyHash) {
  mint(action: Action, policy_id: PolicyId, self: Transaction) {
    let changes = self.mint |> assets.tokens(policy_id) |> dict.to_pairs
    when action is {
      Certify { seed, record_hash } -> {
        expect [Pair(name, quantity)] = changes
        and {
          list.has(self.extra_signatories, verifier)?,
          (bytearray.length(record_hash) == 32)?,
          list.any(self.inputs, fn(input) { input.output_reference == seed })?,
          (quantity == 1)?,
          (name == certificate_name(seed, record_hash))?,
        }
      }
      Retire -> list.all(changes, fn(change) { change.2nd < 0 })
    }
  }

  else(_) {
    fail
  }
}

// ---------------------------------------------------------------- tests

const verifier_key = #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

const stranger_key = #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

const policy = #"cccccccccccccccccccccccccccccccccccccccccccccccccccccccc"

const record =
  #"0202020202020202020202020202020202020202020202020202020202020202"

const seed_ref =
  OutputReference {
    transaction_id: #"0101010101010101010101010101010101010101010101010101010101010101",
    output_index: 1,
  }

const other_ref =
  OutputReference {
    transaction_id: #"0303030303030303030303030303030303030303030303030303030303030303",
    output_index: 0,
  }

fn spending(ref: OutputReference) -> Input {
  Input {
    output_reference: ref,
    output: Output {
      address: from_verification_key(verifier_key),
      value: assets.from_lovelace(5_000_000),
      datum: NoDatum,
      reference_script: None,
    },
  }
}

fn certify_tx(name: ByteArray, quantity: Int) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [spending(other_ref), spending(seed_ref)],
    mint: assets.from_asset(policy, name, quantity),
    extra_signatories: [verifier_key],
  }
}

fn run(action: Action, tx: Transaction) -> Bool {
  tree_record.mint(verifier_key, action, policy, tx)
}

fn certify() -> Action {
  Certify { seed: seed_ref, record_hash: record }
}

test certifies_a_record() {
  run(certify(), certify_tx(certificate_name(seed_ref, record), 1))
}

test rejects_a_missing_verifier_signature() {
  let tx = certify_tx(certificate_name(seed_ref, record), 1)
  !run(certify(), Transaction { ..tx, extra_signatories: [stranger_key] })
}

test rejects_a_seed_that_is_not_spent() {
  let tx = certify_tx(certificate_name(seed_ref, record), 1)
  !run(certify(), Transaction { ..tx, inputs: [spending(other_ref)] })
}

test rejects_more_than_one_copy() {
  !run(certify(), certify_tx(certificate_name(seed_ref, record), 2))
}

test rejects_a_name_for_another_record() {
  let another = #"0404040404040404040404040404040404040404040404040404040404040404"
  !run(certify(), certify_tx(certificate_name(seed_ref, another), 1))
}

test rejects_a_short_record_hash() {
  !run(
    Certify { seed: seed_ref, record_hash: #"0202" },
    certify_tx(certificate_name(seed_ref, #"0202"), 1),
  )
}

test rejects_a_second_token_in_the_same_mint() fail {
  let tx = certify_tx(certificate_name(seed_ref, record), 1)
  run(
    certify(),
    Transaction { ..tx, mint: tx.mint |> assets.add(policy, "extra", 1) },
  )
}

test holder_can_retire_without_the_verifier() {
  let tx = certify_tx(certificate_name(seed_ref, record), -1)
  run(Retire, Transaction { ..tx, extra_signatories: [] })
}

test retire_cannot_mint() {
  !run(Retire, certify_tx("anything", 1))
}

test retire_cannot_hide_a_mint_behind_a_burn() {
  let tx = certify_tx("burned", -1)
  !run(
    Retire,
    Transaction { ..tx, mint: tx.mint |> assets.add(policy, "sneaky", 1) },
  )
}
