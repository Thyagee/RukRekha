/** Public explorer page of a transaction, when the network has one. */
export function explorerUrl(network: string | undefined, txHash: string): string | null {
  return network === "preprod" || network === "preview" ? `https://${network}.cardanoscan.io/transaction/${txHash}` : null;
}
