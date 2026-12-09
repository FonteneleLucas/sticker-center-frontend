import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { IconShieldCheck, IconLock, IconBadgeCheck, IconStripe } from '../components/Icons';
import { api, type PlansInfo, type Quote } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentMeta } from '../lib/seo';

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');

export function PremiumPage() {
  useDocumentMeta('Assinar Premium | Stories & Stickers', 'Assine o Premium mensal ou anual via Pix ou Cartão.');
  const { user, loading, setUser } = useAuth();
  const [plans, setPlans] = useState<PlansInfo | null>(null);
  const [plan, setPlan] = useState<'monthly' | 'annual'>('annual');
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'card'>('pix');
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [couponErr, setCouponErr] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.billing.plans().then(setPlans).catch((e) => setError(e.message));
  }, []);

  // Se mudar de plano, revalida cupom
  useEffect(() => {
    setQuote(null);
    setCouponErr('');
  }, [plan]);

  if (loading) return null;
  if (!user) return <Navigate to="/entrar?redirect=/assinar" replace />;

  const current = plans?.plans.find((p) => p.id === plan);
  const finalCents = quote ? quote.final_cents : current?.price_cents ?? 0;

  async function applyCoupon() {
    setCouponErr('');
    setQuote(null);
    if (!code.trim()) return;
    try {
      setQuote(await api.billing.validateCoupon(plan, code.trim()));
    } catch (e: any) {
      setCouponErr(e.message);
    }
  }

  async function checkout() {
    setBusy(true);
    setError('');

    try {
      const res = await api.billing.checkout(
        plan,
        quote ? code.trim() : undefined,
        finalCents === 0 ? 'card' : paymentMethod,
      );
      if (res.free) {
        setUser(res.user);
        setDone(true);
        return;
      }
      if (res.init_point) {
        window.location.href = res.init_point;
        return;
      }
      setError('Não foi possível iniciar o checkout no Stripe.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#090807]">
      <Header hideMobileSearch />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <h1 className="font-serif text-3xl text-[#F5EDE4]">Seja Premium</h1>
        <p className="mt-1 text-sm text-[#8E7F70]">Libere todas as figurinhas exclusivas via Pix ou Cartão de Crédito.</p>

        {user.is_premium && (
          <div className="mt-6 rounded-xl border border-[#DFB992]/40 bg-[#DFB992]/10 p-4 text-sm text-[#F5EDE4]">
            Você já é Premium{user.premium_until ? ` até ${fmtDate(user.premium_until)}` : ''}.{' '}
            <Link to="/assinatura/retorno" className="text-[#DFB992] underline">Gerenciar assinatura</Link>
          </div>
        )}

        {done ? (
          <div className="mt-8 rounded-2xl border border-green-500/40 bg-green-500/10 p-6 text-[#F5EDE4]">
            <div className="font-semibold text-green-400 text-lg">Pagamento confirmado com sucesso! 🎉</div>
            <p className="mt-2 text-sm text-[#F5EDE4]">
              Seu acesso Premium já está liberado. Baixe e copie todas as figurinhas exclusivas agora mesmo!
            </p>
            <div className="mt-5 flex gap-3">
              <Link to="/" className="btn-primary">Explorar figurinhas</Link>
              <Link to="/assinatura/retorno" className="btn-secondary">Ver minha conta</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {plans?.plans.map((p) => {
                const active = p.id === plan;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlan(p.id)}
                    className={`rounded-2xl border p-5 text-left transition ${active ? 'border-[#DFB992] bg-[#DFB992]/10' : 'border-[#DFB992]/20 bg-[#151210] hover:border-[#DFB992]/50'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-xl text-[#F5EDE4]">{p.label}</span>
                      {p.id === 'annual' && plans.annual_savings_percent > 0 && (
                        <span className="rounded-full bg-[#DFB992] px-2 py-0.5 text-xs font-bold text-[#120F0D]">
                          -{plans.annual_savings_percent}%
                        </span>
                      )}
                    </div>
                    <div className="mt-3 text-3xl font-bold text-[#DFB992]">{brl(p.price_cents)}</div>
                    <div className="text-xs text-[#8E7F70]">
                      {p.id === 'annual' ? 'por ano' : 'por mês'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 rounded-2xl border border-[#DFB992]/15 bg-[#151210] p-5">
              <label className="label">Forma de pagamento</label>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`rounded-xl border p-3.5 text-left transition flex items-center gap-3 ${
                    paymentMethod === 'pix'
                      ? 'border-[#DFB992] bg-[#DFB992]/15 text-[#F5EDE4]'
                      : 'border-[#DFB992]/20 bg-[#120F0D] text-[#8E7F70] hover:border-[#DFB992]/40'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#F5EDE4]">Pix</div>
                    <div className="text-[11px] text-[#8E7F70]">Aprovação imediata</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`rounded-xl border p-3.5 text-left transition flex items-center gap-3 ${
                    paymentMethod === 'card'
                      ? 'border-[#DFB992] bg-[#DFB992]/15 text-[#F5EDE4]'
                      : 'border-[#DFB992]/20 bg-[#120F0D] text-[#8E7F70] hover:border-[#DFB992]/40'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#F5EDE4]">Cartão de crédito ou Apple Pay</div>
                    <div className="text-[11px] text-[#8E7F70]">Renovação automática</div>
                  </div>
                </button>
              </div>
              <p className="mt-2 text-xs text-[#8E7F70]">
                {paymentMethod === 'pix'
                  ? `Pagamento único via Pix. Acesso liberado por ${plan === 'annual' ? '365 dias' : '30 dias'} sem cobranças automáticas no futuro.`
                  : `Assinatura com cobrança recorrente no cartão a cada ${plan === 'annual' ? 'ano' : 'mês'}. Cancele quando quiser.`}
              </p>

              <div className="mt-5 border-t border-[#DFB992]/10 pt-4">
                <label className="label">Cupom de desconto</label>
                <div className="flex gap-2">
                  <input className="input uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CÓDIGO" />
                  <button type="button" className="btn-secondary" onClick={applyCoupon}>Aplicar</button>
                </div>
                {couponErr && <p className="mt-2 text-sm text-red-400">{couponErr}</p>}
                {quote && (
                  <p className="mt-2 text-sm text-green-400">
                    Cupom {quote.coupon_code} aplicado: -{brl(quote.discount_cents)}
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#DFB992]/10 pt-4">
                <span className="text-[#8E7F70]">Total {plan === 'annual' ? 'anual' : 'mensal'}</span>
                <span className="text-2xl font-bold text-[#F5EDE4]">{brl(finalCents)}</span>
              </div>
              {quote && paymentMethod === 'card' && (
                <p className="mt-1 text-xs text-[#8E7F70]">O desconto vale para todas as renovações.</p>
              )}

              {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
              {plans && !plans.payments_enabled && finalCents > 0 && (
                <p className="mt-3 text-sm text-yellow-400">Pagamentos ainda não configurados no servidor.</p>
              )}
              <button className="btn-primary mt-4 w-full" onClick={checkout} disabled={busy || !plans}>
                {busy
                  ? 'Aguarde…'
                  : finalCents === 0
                  ? 'Ativar gratuitamente'
                  : paymentMethod === 'pix'
                  ? 'Pagar com Pix'
                  : 'Pagar com Cartão'}
              </button>

              {/* Selos de Confiança e Segurança */}
              <div className="mt-6 border-t border-[#DFB992]/10 pt-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="flex items-center gap-2.5 rounded-lg bg-[#120F0D] px-3 py-2 text-left">
                    <IconShieldCheck size={20} className="shrink-0 text-[#DFB992]" />
                    <div>
                      <div className="text-xs font-medium text-[#F5EDE4]">Site Confiável</div>
                      <div className="text-[10px] text-[#8E7F70]">100% verificado</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-lg bg-[#120F0D] px-3 py-2 text-left">
                    <IconBadgeCheck size={20} className="shrink-0 text-[#DFB992]" />
                    <div>
                      <div className="text-xs font-medium text-[#F5EDE4]">Compra Garantida</div>
                      <div className="text-[10px] text-[#8E7F70]">Acesso imediato</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-lg bg-[#120F0D] px-3 py-2 text-left">
                    <IconLock size={20} className="shrink-0 text-[#DFB992]" />
                    <div>
                      <div className="text-xs font-medium text-[#F5EDE4]">Ambiente Seguro</div>
                      <div className="text-[10px] text-[#8E7F70]">Criptografia SSL</div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-center gap-2 text-xs text-[#8E7F70]">
                  <span>Pagamento seguro via</span>
                  <div className="inline-flex items-center rounded-md border border-[#DFB992]/20 bg-[#120F0D] px-2.5 py-1 text-[#635BFF]">
                    <IconStripe size={48} />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

export function SubscriptionReturnPage() {
  useDocumentMeta('Minha assinatura | Stories & Stickers', 'Status da sua assinatura Premium.');
  const { user, loading, setUser, logout } = useAuth();
  const [params] = useSearchParams();
  const [syncing, setSyncing] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const paymentOrPreapprovalId =
    params.get('session_id') ||
    params.get('preapproval_id') ||
    params.get('payment_id') ||
    params.get('collection_id') ||
    params.get('id') ||
    undefined;

  async function recheckNow() {
    setSyncing(true);
    setError('');
    try {
      setUser(await api.billing.sync(paymentOrPreapprovalId));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    if (loading || !user) return;
    api.billing
      .sync(paymentOrPreapprovalId)
      .then(setUser)
      .catch((e) => setError(e.message))
      .finally(() => setSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user?.id]);

  if (loading) return null;
  if (!user) return <Navigate to="/entrar?redirect=/assinatura/retorno" replace />;

  const sub = user.subscription;
  const returned =
    params.has('session_id') ||
    params.has('sub') ||
    params.has('preapproval_id') ||
    params.has('payment_id') ||
    params.has('collection_id');

  async function cancel() {
    if (!window.confirm('Cancelar a renovação da assinatura? O acesso continua até o fim do período pago.')) return;
    setCancelling(true);
    try {
      setUser(await api.billing.cancel());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCancelling(false);
    }
  }

  async function openStripePortal() {
    try {
      const res = await api.billing.portal();
      if (res.url) window.location.href = res.url;
    } catch (e: any) {
      setError(e.message);
    }
  }

  let message = returned ? 'Sua assinatura' : 'Meu Perfil';
  if (syncing) message = 'Confirmando pagamento…';
  else if (returned && user.is_premium) message = 'Pagamento confirmado! Bem-vindo ao Premium.';
  else if (returned && sub?.status === 'pending') message = 'Pagamento pendente. Assim que confirmado, o acesso é liberado.';
  else if (returned) message = 'Não identificamos um pagamento aprovado.';

  return (
    <div className="flex min-h-screen flex-col bg-[#090807]">
      <Header hideMobileSearch />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-12">
        <h1 className="font-serif text-3xl text-[#F5EDE4]">{message}</h1>
        <div className="mt-6 space-y-2 rounded-2xl border border-[#DFB992]/15 bg-[#151210] p-5 text-sm text-[#F5EDE4]">
          {user.name && <div>Nome: <span className="font-semibold">{user.name}</span></div>}
          <div>E-mail: <span className="font-semibold">{user.email}</span></div>
          <div>Plano: <span className="font-semibold text-[#DFB992]">{user.is_premium ? '★ Premium Ativo' : 'Gratuito'}</span></div>
          {sub && (user.is_premium || sub.status === 'paused' || sub.status === 'cancelled') && (
            <>
              <div>
                Tipo:{' '}
                <span className="font-semibold">
                  {sub.provider === 'stripe_pix'
                    ? 'Pix (Stripe)'
                    : sub.provider === 'mercadopago_pix'
                    ? 'Pagamento Pix'
                    : sub.provider === 'stripe'
                    ? 'Cartão / Apple Pay (Stripe)'
                    : sub.provider === 'coupon'
                    ? 'Cupom Promocional'
                    : 'Assinatura Recorrente'}
                </span>
              </div>
              <div>Plano: <span className="font-semibold">{sub.plan === 'annual' ? 'Anual' : 'Mensal'}</span></div>
              <div>
                Status:{' '}
                <span className={`font-semibold ${sub.status === 'cancelled' ? 'text-amber-400' : sub.status === 'authorized' ? 'text-green-400' : 'text-neutral-300'}`}>
                  {sub.provider === 'stripe_pix' || sub.provider === 'mercadopago_pix'
                    ? sub.status === 'authorized'
                      ? 'Pagamento único confirmado (sem renovação automática)'
                      : sub.status === 'pending'
                      ? 'Aguardando pagamento Pix'
                      : 'Expirado / Cancelado'
                    : sub.status === 'cancelled'
                    ? 'Cancelada (não haverá novas cobranças)'
                    : sub.status === 'authorized'
                    ? 'Ativa (renovação automática)'
                    : sub.status === 'paused'
                    ? 'Pausada / Pagamento pendente'
                    : sub.status}
                </span>
              </div>
              <div>Valor: {brl(sub.amount_cents)}{sub.coupon_code ? ` (cupom ${sub.coupon_code})` : ''}</div>
              {sub.provider === 'stripe' && sub.status === 'authorized' && sub.next_payment_date && (
                <div>Próxima renovação: {fmtDate(sub.next_payment_date)}</div>
              )}
            </>
          )}
          {user.is_premium && user.premium_until && (
            <div className="pt-1 border-t border-[#DFB992]/10 text-[#DFB992]">
              Acesso Premium garantido até: <span className="font-semibold">{fmtDate(user.premium_until)}</span>
            </div>
          )}
        </div>
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        <div className="grid grid-cols-2 gap-3 mt-6">
          <Link to="/" className="btn-primary text-center">Explorar figurinhas</Link>
          {!user.is_premium && returned && (
            <button className="btn-secondary text-center" onClick={recheckNow} disabled={syncing}>
              {syncing ? 'Verificando…' : 'Verificar pagamento'}
            </button>
          )}
          {!user.is_premium && (
            <Link to="/assinar" className="btn-secondary text-center">
              {sub?.status === 'cancelled' ? 'Nova assinatura' : 'Assinar Premium'}
            </Link>
          )}
          {user.is_premium && sub?.provider === 'stripe' && (
            <button className="btn-secondary text-center" onClick={openStripePortal}>
              Gerenciar no Stripe
            </button>
          )}
          {user.is_premium && sub?.provider !== 'stripe_pix' && sub?.provider !== 'mercadopago_pix' && sub?.status === 'authorized' && (
            <button className="btn-secondary text-center" onClick={cancel} disabled={cancelling}>
              {cancelling ? 'Cancelando…' : 'Cancelar assinatura'}
            </button>
          )}
        </div>

        {/* Botão Sair da conta posicionado colado ao rodapé do lado direito */}
        <div className="mt-16 pt-6 border-t border-[#DFB992]/10 flex justify-end">
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 px-5 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 active:scale-95 transition"
            title="Encerrar sessão"
          >
            Sair da conta
          </button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
