import { Landmark, Wallet, CreditCard, Banknote } from 'lucide-react';
export default function AccountIcon({ type }) {
  const Icon =
    { cash: Banknote, credit: CreditCard, card: CreditCard, online: Landmark }[type] || Wallet;
  return (
    <i className={'tx-glyph acc-' + type}>
      <Icon size={19} />
    </i>
  );
}
