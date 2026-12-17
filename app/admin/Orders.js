"use client";

import { productText } from "../../i18n/product-text";
import { useActionDialog } from "../../components/ActionDialog";

import { ActionLink as Link, Spinner } from "../../components/Loading";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { statuses } from "../../lib/order-rules";
import { formatPrice, formatWeight, interpolate } from "../../i18n/locale";
import { useAdminCopy } from "./interface";

function Order({ order }) {
  const router = useRouter();
  const ask = useActionDialog();
  const { copy, locale } = useAdminCopy();
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = saving || refreshing;
  const [next, setNext] = useState(order.status);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);
  async function change() {
    const to = next;
    if (to === order.status) return;
    if (busy || (to === "CANCELLED" && !await ask({
      title: copy.cancelOrder, message: copy.cancelWarning, items: [order.reference], accept: copy.cancelOrder, danger: true,
    }))) return;
    if (order.status === "CANCELLED" && !await ask({
      title: copy.reopenOrder, message: copy.reopenWarning, items: [order.reference], accept: copy.reopenOrder,
    })) return;
    setSaving(true);
    setSaved(null);
    setError(null);
    try {
      const response = await fetch(`/api/admin/orders/${order.id}/`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: order.status, to }),
      });
      if (response.ok) {
        setSaved(to);
      } else if (response.status === 409) {
        const result = await response.json();
        setError(result.error === "inventoryConflict" ? "inventoryConflict" : "orderConflict");
      } else {
        setError("unavailable");
      }
      startRefresh(() => router.refresh());
    } catch {
      setError("unavailable");
    } finally {
      setSaving(false);
    }
  }
  return <article className="admin-panel admin-stack admin-order">
    <div className="admin-actions">
      <h2><bdi>{order.reference}</bdi></h2>
      <span className="admin-status" data-status={order.status}>{copy[order.status]}</span>
      <time dateTime={order.createdAt.toISOString()}>{order.createdAt.toLocaleString(locale + "-MA", {
        dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca",
      })}</time>
    </div>
    <div>
      <strong dir="auto">{order.name}</strong> · <a dir="ltr" href={"tel:" + order.phone}>{order.phone}</a>
      <p dir="auto">{order.address}</p>
    </div>
    <ul>{order.items.map((item) => <li key={item.variantId}>
      <span>{productText(item, locale)} · <bdi>{item.sku}</bdi> · <bdi>{formatWeight(locale, item.grams, item.sizeUnit)}</bdi></span>
      <bdi>{item.quantity} × {formatPrice(locale, item.unitPrice)}</bdi>
    </li>)}</ul>
    <div className="admin-actions">
      <strong>{copy.totalOrder} <bdi>{formatPrice(locale, order.total)}</bdi></strong>
      <span>{copy.cod}</span>
    </div>
    <div className="admin-actions order-update">
      <label>{copy.statusLabel}
        <select value={next} disabled={busy} aria-label={copy.statusLabel + " " + order.reference}
          onChange={(event) => { setNext(event.target.value); setSaved(null); setError(null); }}>
          {statuses.map((value) => <option key={value} value={value}>{copy[value]}</option>)}
        </select>
      </label>
      <button disabled={busy || next === order.status} onClick={change}
        className={next === "CANCELLED" ? "admin-secondary admin-danger" : "admin-primary"}>
        {busy ? <Spinner label={copy.working} /> : copy.saveStatus}
      </button>
      {!busy && saved === order.status && <span className="admin-success" role="status">{copy.saved}</span>}
    </div>
    {error && <p role="alert" className="admin-error">{copy[error]}</p>}
  </article>;
}

export default function Orders({ rows, count, page, pages, status }) {
  const { copy } = useAdminCopy();
  const href = (n) => `/admin/orders/?page=${n}&status=${status ?? ""}`;
  return <>
    <div className="admin-title"><h1>{copy.orders} ({count})</h1></div>
    <nav className="admin-actions" aria-label={copy.statusLabel}>
      {["", ...statuses].map((key) => <Link key={key}
        href={key ? "/admin/orders/?status=" + key : "/admin/orders/"}
        className={(status ?? "") === key ? "admin-primary" : "admin-secondary"}>
        {key ? copy[key] : copy.all}
      </Link>)}
    </nav>
    {!count && <p className="admin-panel">{copy.noOrders}</p>}
    {rows.map((order) => <Order key={order.id} order={order} />)}
    {pages > 1 && <nav className="admin-pagination" aria-label={copy.orders}>
      {page > 1 && <Link href={href(page - 1)}>{copy.previous}</Link>}
      {interpolate(copy.page, { page, pages })}
      {page < pages && <Link href={href(page + 1)}>{copy.next}</Link>}
    </nav>}
  </>;
}
