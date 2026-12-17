"use client";

import { productText } from "../../i18n/product-text";
import { useActionDialog } from "../../components/ActionDialog";

import { useState, useTransition } from "react";
import { username as usernameSchema } from "../../lib/rules";
import ProductPagination from "../../components/ProductPagination";
import Image from "next/image";
import { ActionLink as Link, Spinner } from "../../components/Loading";
import { usePathname, useRouter } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import { LanguageSwitcher, useLanguage } from "../../i18n/LanguageProvider";
import { formatNumber, formatWeight } from "../../i18n/locale";

export function useAdminCopy() {
  const { locale, t } = useLanguage();
  return { locale, copy: t.admin };
}

export function AdminFailure({ code = "unavailable" }) {
  const { copy } = useAdminCopy();
  return <section className="admin-panel"><p role="alert">{copy[code]}</p><Link href="/admin/products/">{copy.back}</Link></section>;
}

export function AdminHeader() {
  const { copy } = useAdminCopy();
  const path = usePathname();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function logout() {
    setBusy(true);
    setFailed(false);
    try {
      await signOut({ callbackUrl: "/admin/login/" });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return <header className="admin-header">
    <Link className="admin-brand" href="/admin/">{copy.brand}</Link>
    <nav aria-label={copy.dashboard}>
      <Link aria-current={path === "/admin/" ? "page" : undefined} href="/admin/">{copy.dashboard}</Link>
      <Link aria-current={path.startsWith("/admin/products") ? "page" : undefined} href="/admin/products/">{copy.products}</Link>
      <Link aria-current={path.startsWith("/admin/orders") ? "page" : undefined} href="/admin/orders/">{copy.orders}</Link>
      <Link href="/">{copy.store}</Link>
    </nav>
    <div className="admin-actions">
      <LanguageSwitcher />
      <button type="button" onClick={logout} disabled={busy}>{busy ? <Spinner label={copy.working} /> : copy.logout}</button>
    </div>
    {failed && <p role="alert">{copy.unavailable}</p>}
  </header>;
}

export function Login() {
  const { copy } = useAdminCopy();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const data = new FormData(event.currentTarget);
    try {
      const result = await signIn("credentials", {
        identifier: data.get("identifier"), password: data.get("password"), redirect: false, callbackUrl: "/admin/",
      });
      if (result?.ok && !result.error) {
        router.replace("/admin/");
        router.refresh();
        return;
      }
    } catch {}
    setFailed(true);
    setBusy(false);
  }
  return <main className="admin-login">
    <div className="admin-login-nav"><Link href="/">{copy.store}</Link><LanguageSwitcher /></div>
    <form onSubmit={submit} noValidate className="admin-panel admin-stack">
      <span className="eyebrow">{copy.brand}</span>
      <h1>{copy.login}</h1><p>{copy.loginIntro}</p>
      <label>{copy.identifier}<input name="identifier" type="text" autoCapitalize="none" spellCheck={false} dir="ltr" autoComplete="username" maxLength={254} required /></label>
      <label>{copy.password}<input name="password" dir="ltr" type="password" autoComplete="current-password" required maxLength={256} /></label>
      {failed && <p className="admin-error" role="alert">{copy.loginError}</p>}
      <button className="admin-primary" disabled={busy}>{busy ? <Spinner label={copy.working} /> : copy.signIn}</button>
    </form>
  </main>;
}

function UsernameForm({ initial }) {
  const ask = useActionDialog();
  const { copy } = useAdminCopy();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const parsed = usernameSchema.safeParse(value);
    if (!parsed.success) return setError("usernameFormat");
    if (parsed.data === initial || !await ask({
      title: copy.usernameSave, message: copy.usernameConfirm, items: [parsed.data], accept: copy.usernameSave,
    })) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/username/", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: parsed.data }),
      });
      if (!response.ok) {
        setError(({ 400: "usernameFormat", 403: "unauthorized", 409: "usernameTaken" })[response.status] ?? "unavailable");
        setBusy(false);
        return;
      }
      // Account updates invalidate the previous session version.
      await signOut({ callbackUrl: "/admin/login/" });
    } catch {
      setError("unavailable");
      setBusy(false);
    }
  }
  return <form onSubmit={save} className="admin-panel admin-stack" noValidate>
    <h2>{copy.username}</h2>
    <div className="admin-actions">
      <input className="username-input" aria-label={copy.username} dir="ltr" autoComplete="username"
        value={value} onChange={(event) => { setValue(event.target.value); setError(null); }}
        aria-invalid={error === "usernameFormat" || error === "usernameTaken"}
        aria-describedby="username-note" disabled={busy} maxLength={32} autoCapitalize="none" spellCheck={false} />
      <button className="admin-primary" disabled={busy || value.trim().toLowerCase() === initial}>
        {busy ? <Spinner label={copy.working} /> : copy.usernameSave}
      </button>
    </div>
    <small id="username-note">{copy.usernameFormat}</small>
    {error && <p role="alert" className="admin-error">{copy[error]}</p>}
  </form>;
}

export function Overview({ counts, recent, username }) {
  const { copy, locale } = useAdminCopy();
  return <>
    <div className="admin-title"><h1>{copy.overview}</h1><div className="admin-actions">
      <Link className="admin-secondary" href="/admin/orders/">{copy.orders}</Link>
      <Link className="admin-secondary" href="/admin/products/">{copy.manage}</Link>
      <Link className="admin-primary" href="/admin/products/new/">{copy.new}</Link>
    </div></div>
    <dl className="admin-metrics">
      {["total", "published", "activeVariants", "low", "out"].map((key, index) =>
        <div className="admin-panel" key={key}><dt>{copy[key]}</dt><dd><bdi>{formatNumber(locale, counts[index])}</bdi></dd></div>)}
    </dl>
    <UsernameForm initial={username} />
    <section className="admin-panel admin-stack">
      <h2>{copy.recent}</h2>
      {!recent.length && <p>{copy.none}</p>}
      {recent.map((row) => <div className="admin-actions admin-recent" key={row.id}>
        <strong>{productText(row, locale)}</strong>
        <span className="admin-status" data-status={row.status}>{copy[row.status]}</span>
        <EditLink row={row} />
      </div>)}
    </section>
  </>;
}

function EditLink({ row }) {
  const { copy, locale } = useAdminCopy();
  return <Link className="admin-secondary" href={`/admin/products/${row.id}/`}
    aria-label={copy.edit + " " + productText(row, locale)}>{copy.modify}</Link>;
}

export function AdminImage({ image, className }) {
  const { locale } = useAdminCopy();
  return <Image className={className} src={image.secureUrl} alt={productText(image, locale, "alt")}
    width={image.width} height={image.height} sizes="(max-width: 700px) 45vw, 220px" />;
}

export function ProductList({ rows, q, filter, page, pages }) {
  const { copy, locale } = useAdminCopy();
  const router = useRouter();
  const [filtering, startFilter] = useTransition();
  const [selected, setSelected] = useState([]);
  const ask = useActionDialog();
  const [deleting, startDelete] = useTransition();
  const checked = rows.filter((row) => selected.includes(row.id));
  const allSelected = checked.length === rows.length;
  const busy = deleting || filtering;

  async function remove(targets) {
    const name = (row) => productText(row, locale) + " (" + row.slug + ")";
    const title = targets.length === 1 ? copy.deleteProduct : copy.deleteSelected;
    if (!await ask({
      title, message: copy.confirmDeleteProducts, items: targets.map(name), accept: copy.remove, danger: true,
    })) return;
    startDelete(async () => {
      try {
        const response = await fetch("/api/admin/catalog/", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(targets.map(({ id, revision }) => ({ id, revision }))),
        });
        if (!response.ok) {
          const { error, fields } = await response.json();
          const blocked = new Set(fields?.productIds);
          const eligible = targets.filter((row) => !blocked.has(row.id));
          const canReselect = blocked.size > 0 && eligible.length > 0;
          const reselect = await ask({
            title, message: copy[error] || copy.unavailable, danger: true,
            items: targets.filter((row) => blocked.has(row.id)).map(name),
            accept: canReselect ? copy.selectEligible : null,
          });
          if (reselect) setSelected(eligible.map((row) => row.id));
          return;
        }
        setSelected([]);
        router.refresh();
      } catch {
        ask({ title, message: copy.unavailable, danger: true });
      }
    });
  }

  function filterProducts(event) {
    event.preventDefault();
    const params = new URLSearchParams(new FormData(event.currentTarget));
    params.delete("page");
    startFilter(() => router.push("/admin/products/?" + params));
  }
  const statuses = ["DRAFT", "PUBLISHED", "ARCHIVED"];
  function pageUrl(number) {
    const params = new URLSearchParams({ page: String(number) });
    if (q) params.set("q", q);
    if (filter) params.set("status", filter);
    return "/admin/products/?" + params;
  }
  return <>
    <div className="admin-title"><h1>{copy.products}</h1><Link className="admin-primary" href="/admin/products/new/">{copy.new}</Link></div>
    <section className="admin-panel admin-stack">
      <form key={JSON.stringify([q, filter])} onSubmit={filterProducts} className="admin-filters" action="/admin/products/">
        <label>{copy.search}<input name="q" defaultValue={q} maxLength={100} dir="auto" /></label>
        <label>{copy.statusLabel}<select name="status" defaultValue={filter}>
          <option value="">{copy.all}</option>
          {statuses.map((key) => <option key={key} value={key}>{copy[key]}</option>)}
        </select></label>
        <button disabled={busy} className="admin-secondary">{filtering ? <Spinner label={copy.working} /> : copy.filter}</button>
      </form>
      {(checked.length > 0 || deleting) && <div className="admin-actions">
        <button type="button" className="admin-secondary admin-danger" disabled={busy} onClick={() => remove(checked)}>
          {deleting ? <Spinner label={copy.working} /> : `${copy.deleteSelected} (${formatNumber(locale, checked.length)})`}
        </button>
      </div>}
      {rows.length ? <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr>
          <th scope="col"><input type="checkbox" className="product-select" aria-label={copy.selectPage} title={copy.selectPage}
            disabled={busy} checked={allSelected}
            ref={(input) => { if (input) input.indeterminate = checked.length > 0 && !allSelected; }}
            onChange={(e) => setSelected(e.target.checked ? rows.map((row) => row.id) : [])} /></th>
          <th scope="col">{copy.product}</th><th scope="col">{copy.statusLabel}</th><th scope="col">{copy.stock}</th><th scope="col">{copy.actions}</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id} className={selected.includes(row.id) ? "product-selected" : undefined}>
          <td><input type="checkbox" className="product-select" aria-label={copy.selectProduct + " " + productText(row, locale)}
            disabled={busy} checked={selected.includes(row.id)}
            onChange={(e) => setSelected(e.target.checked ? [...selected, row.id] : selected.filter((id) => id !== row.id))} /></td>
          <td><Link className="admin-product-link" href={`/admin/products/${row.id}/`}>
            {row.image && <AdminImage image={row.image} className="admin-thumb" />}
            <span><strong>{productText(row, locale)}</strong><small><bdi>{row.slug}</bdi></small></span>
          </Link></td>
          <td><span className="admin-status" data-status={row.status}>{copy[row.status]}</span></td>
          <td>{row.variants.length ? <ul className="admin-stock-list">
            {row.variants.map(({ id, stock, grams, sizeUnit }) => <li key={id} className={stock <= 5 ? "admin-stock-low" : undefined}>
              <bdi>{formatWeight(locale, grams, sizeUnit)}</bdi><span aria-hidden="true">·</span><bdi>{formatNumber(locale, stock)}</bdi>{stock === 0 && <span>{copy.out}</span>}
            </li>)}
          </ul> : copy.noActive}</td>
          <td><div className="product-row-actions">
            <EditLink row={row} />
            <button className="admin-secondary admin-danger product-delete" type="button" disabled={busy}
              aria-label={copy.deleteProduct + " " + productText(row, locale)} title={copy.deleteProduct}
              onClick={() => remove([row])}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
              </svg>
            </button>
          </div></td>
        </tr>)}</tbody>
      </table></div> : <p role="status">{copy.none}</p>}
      <ProductPagination page={page} pages={pages} href={pageUrl} />
    </section>
  </>;
}
