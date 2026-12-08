"use client";

import { Phone, Send, Undo2, FlaskConical } from "lucide-react";
import {
  useFakeGokadaAction,
  useSendToGokada,
  useTakeBackFromGokada,
} from "@/hooks";
import {
  CARRIER_LABELS,
  carrierOf,
  carrierStateLabel,
  deliveryMoney,
  gokadaActions,
} from "@/lib/carrier";
import type { AdminTransactionSummary, FakeGokadaAction } from "@/types";

function formatNaira(n: number): string {
  if (!Number.isFinite(n)) return "₦0";
  return `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

const BADGE_TONES = {
  PICKUP: "bg-gray-100 text-gray-600",
  OWN: "bg-green-50 text-green-800",
  GOKADA: "bg-sky-50 text-sky-800",
  NONE: "bg-orange-50 text-orange-700",
} as const;

/** Our rider / Gokada / Not assigned — who carries this delivery. */
export function CarrierBadge({
  transaction,
}: {
  transaction: AdminTransactionSummary;
}) {
  const kind = carrierOf(transaction);
  if (kind === "PICKUP") return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${BADGE_TONES[kind]}`}
    >
      {CARRIER_LABELS[kind]}
    </span>
  );
}

/** "Send to Gokada now", in the row's action column, when it can work. */
export function SendToGokadaButton({
  transaction,
  gokadaOn,
}: {
  transaction: AdminTransactionSummary;
  gokadaOn: boolean;
}) {
  const send = useSendToGokada();
  if (!gokadaActions(transaction, gokadaOn).canSend) return null;
  return (
    <>
      <button
        onClick={(e) => {
          e.stopPropagation();
          send.mutate(transaction.reference);
        }}
        disabled={send.isPending}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold font-dm bg-sky-50 text-sky-800 hover:bg-sky-100 disabled:opacity-50 whitespace-nowrap"
        title="Book Gokada for this delivery now, without waiting for our riders"
      >
        <Send size={13} />
        {send.isPending ? "Booking…" : "Send to Gokada now"}
      </button>
      {send.error && (
        <span className="max-w-[220px] text-[11px] text-red-600">
          {send.error.message}
        </span>
      )}
    </>
  );
}

/** One code, labelled, in monospace. */
function Code({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-gray-500">{label}</span>
      <span className="font-mono font-bold tracking-[0.1em] text-gray-900">
        {value}
      </span>
    </span>
  );
}

/** The fake Gokada's scenario steps, in the order a delivery goes through them. */
const FAKE_STEPS: { action: FakeGokadaAction; label: string }[] = [
  { action: "assign", label: "Rider accepts" },
  { action: "arrive-pickup", label: "Arrive at vendor" },
  { action: "pick-up", label: "Pick up" },
  { action: "arrive-dropoff", label: "Arrive at buyer" },
  { action: "deliver", label: "Deliver" },
  { action: "cancel", label: "Cancel" },
  { action: "no-rider", label: "No rider" },
];

/**
 * Gokada's side of a delivery, in the expanded row: where it has got to, its rider, every
 * code, the money, and what can be done — plus the fake's scenario buttons on staging.
 */
export function DeliveryDetails({
  transaction,
  gokadaOn,
  fake,
}: {
  transaction: AdminTransactionSummary;
  gokadaOn: boolean;
  fake: boolean;
}) {
  const takeBack = useTakeBackFromGokada();
  const fakeStep = useFakeGokadaAction();

  if (transaction.fulfillmentType !== "DELIVERY") return null;

  const carrier = transaction.carrier ?? null;
  const kind = carrierOf(transaction);
  const actions = gokadaActions(transaction, gokadaOn);
  const money = deliveryMoney(transaction);
  const showGokada = kind === "GOKADA" || (carrier?.attempts ?? 0) > 0;

  return (
    <div className="flex flex-col gap-2 border-t border-gray-200 pt-3 text-xs font-dm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold uppercase tracking-wide text-gray-500">
          Delivery
        </span>
        <CarrierBadge transaction={transaction} />
        {showGokada && carrier && (
          <span className="text-gray-700">
            {carrierStateLabel(carrier.state)}
            {carrier.reference && (
              <span className="ml-2 font-mono text-gray-500">
                Gokada {carrier.reference}
              </span>
            )}
            {carrier.attempts > 1 && (
              <span className="ml-2 text-gray-500">
                · {carrier.attempts} booking attempts
              </span>
            )}
          </span>
        )}
      </div>

      {carrier?.courier && (
        <div className="flex flex-wrap items-center gap-3 text-gray-700">
          <span>
            Gokada rider <b className="text-gray-900">{carrier.courier.name}</b>
          </span>
          {carrier.courier.externalId && (
            <span className="font-mono text-gray-500">
              ID {carrier.courier.externalId}
            </span>
          )}
          {carrier.courier.phone && (
            <a
              href={`tel:${carrier.courier.phone}`}
              className="inline-flex items-center gap-1 text-gray-600 hover:text-recommend-green"
            >
              <Phone size={11} /> {carrier.courier.phone}
            </a>
          )}
          {carrier.trackingUrl && (
            <a
              href={carrier.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-recommend-green hover:underline"
            >
              Gokada&apos;s map
            </a>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <Code label="Pickup (vendor → Gokada)" value={carrier?.pickupCode} />
        <Code label="Dropoff (buyer → Gokada)" value={carrier?.dropoffCode} />
        <Code
          label="Collection (our rider → vendor)"
          value={transaction.collectionCode}
        />
        <Code
          label="Delivery (buyer → rider)"
          value={transaction.deliveryCode}
        />
      </div>

      <p className="text-gray-700">
        Charged <b>{formatNaira(money.charged)}</b>
        {money.source && (
          <span className="text-gray-500">
            {" "}
            ({money.source === "QUOTE" ? "Gokada quote" : "flat fee"})
          </span>
        )}
        {money.gokada !== null && (
          <>
            {" · "}Gokada <b>{formatNaira(money.gokada)}</b>
            {" · "}
            <span
              className={
                money.difference! < 0
                  ? "font-bold text-red-700"
                  : "font-bold text-green-700"
              }
            >
              {money.difference! >= 0 ? "+" : "−"}
              {formatNaira(Math.abs(money.difference!))}
            </span>
          </>
        )}
      </p>

      {actions.canTakeBack && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => takeBack.mutate(transaction.reference)}
            disabled={takeBack.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-1.5 font-bold text-white hover:bg-gray-900 disabled:opacity-50"
            title="Cancel the Gokada booking so one of our riders can take it"
          >
            <Undo2 size={13} />
            {takeBack.isPending ? "Taking back…" : "Take back from Gokada"}
          </button>
          {takeBack.error && (
            <span className="text-red-600">{takeBack.error.message}</span>
          )}
        </div>
      )}

      {actions.assignLocked && (
        <p className="text-gray-500">
          Gokada&apos;s rider was first, so our riders can&apos;t be assigned.
          Take it back from Gokada first if you must.
        </p>
      )}

      {fake && kind === "GOKADA" && carrier?.reference && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed border-sky-300 bg-sky-50/60 p-2">
          <span className="inline-flex items-center gap-1 font-bold text-sky-800">
            <FlaskConical size={12} /> Fake Gokada
          </span>
          {FAKE_STEPS.map((step) => (
            <button
              key={step.action}
              onClick={() =>
                fakeStep.mutate({
                  carrierReference: carrier.reference!,
                  action: step.action,
                })
              }
              disabled={fakeStep.isPending}
              className="rounded-md bg-white px-2 py-1 font-bold text-sky-800 shadow-sm hover:bg-sky-100 disabled:opacity-50"
            >
              {step.label}
            </button>
          ))}
          {fakeStep.error && (
            <span className="text-red-600">{fakeStep.error.message}</span>
          )}
        </div>
      )}
    </div>
  );
}
