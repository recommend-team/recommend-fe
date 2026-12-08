import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import AssignRiderDialog from "@/components/organisms/AssignRiderDialog";
import AddRiderDialog from "@/components/organisms/AddRiderDialog";
import AdminTransactionsPage from "@/app/admin/(guarded)/transactions/page";
import type { AdminRider, AdminTransactionSummary } from "@/types";

// ─── Doubles ──────────────────────────────────────────────────────────────────

const assignMutate = jest.fn();
const createMutate = jest.fn();
const dispatchMutate = jest.fn();
let assignState: Record<string, unknown> = {};
let createState: Record<string, unknown> = {};
let riders: AdminRider[] = [];
let ridersQuery: Record<string, unknown> = {};
let transactions: AdminTransactionSummary[] = [];
let transactionFilters: Record<string, unknown> = {};
const sendMutate = jest.fn();
const takeBackMutate = jest.fn();
const fakeMutate = jest.fn();
let gokadaPanel: Record<string, unknown> | undefined;

jest.mock("@/hooks", () => ({
  useRiders: (filters: Record<string, unknown>) => {
    ridersQuery = filters;
    return { data: { items: riders, total: riders.length }, isLoading: false, isError: false };
  },
  useAssignRider: () => ({ mutate: assignMutate, isPending: false, ...assignState }),
  useCreateRider: () => ({ mutate: createMutate, isPending: false, ...createState }),
  useAdminTransactions: (filters: Record<string, unknown>) => {
    transactionFilters = filters;
    return { data: { items: transactions, total: transactions.length }, isLoading: false, isError: false };
  },
  useVerifyTransaction: () => ({ mutate: jest.fn(), isPending: false }),
  useDispatchTransaction: () => ({ mutate: dispatchMutate, isPending: false, error: null }),
  useCompleteTransaction: () => ({ mutate: jest.fn(), isPending: false, error: null }),
  useOverrideTransactionStatus: () => ({ mutate: jest.fn(), isPending: false }),
  useTransactionHistory: () => ({ data: [], isLoading: false }),
  useGokadaPanel: () => ({ data: gokadaPanel }),
  useSendToGokada: () => ({ mutate: sendMutate, isPending: false, error: null }),
  useTakeBackFromGokada: () => ({ mutate: takeBackMutate, isPending: false, error: null }),
  useFakeGokadaAction: () => ({ mutate: fakeMutate, isPending: false, error: null }),
}));

const rider = (over: Partial<AdminRider> = {}): AdminRider => ({
  id: "r1",
  firstName: "Musa",
  lastName: "Bello",
  email: null,
  phoneNumber: "+2348011111111",
  riderType: "INDIVIDUAL",
  riderNote: null,
  status: "APPROVED",
  createdAt: "2026-10-01T09:00:00Z",
  activeDeliveries: 0,
  completedDeliveries: 3,
  ...over,
});

const tx = (over: Partial<AdminTransactionSummary> = {}): AdminTransactionSummary => ({
  id: "ck1",
  reference: "REC-AAA",
  status: "READY",
  buyerName: "Ada Obi",
  buyerPhone: "+2348000000001",
  buyerEmail: null,
  fulfillmentType: "DELIVERY",
  deliveryAddress: "12 Admiralty Way",
  goodsTotal: 7000,
  deliveryFee: 1500,
  totalAmount: 8500,
  paidAt: "2026-10-06T09:00:00Z",
  createdAt: "2026-10-06T09:00:00Z",
  deliveryCode: null,
  rider: null,
  riderAssignedAt: null,
  source: "CHAT",
  buyerOnChat: true,
  dispatchedAt: null,
  stuck: false,
  vendors: [],
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  assignState = {};
  createState = {};
  riders = [];
  transactions = [];
  gokadaPanel = undefined;
});

// ─── The rider picker ─────────────────────────────────────────────────────────

describe("AssignRiderDialog", () => {
  it("offers approved riders only, with what each is already carrying", () => {
    riders = [
      rider(),
      rider({ id: "r2", firstName: "Tunde", phoneNumber: "+2348022222222", activeDeliveries: 2 }),
    ];
    render(<AssignRiderDialog transaction={tx()} onClose={jest.fn()} />);

    expect(ridersQuery.status).toBe("APPROVED");
    expect(screen.getByText("Free now")).toBeInTheDocument();
    expect(screen.getByText("2 in progress")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /\+2348011111111/ })).toHaveAttribute(
      "href",
      "tel:+2348011111111"
    );
  });

  it("assigns the rider picked, and closes", () => {
    riders = [rider()];
    const onClose = jest.fn();
    render(<AssignRiderDialog transaction={tx()} onClose={onClose} />);

    act(() => screen.getByRole("button", { name: "Assign" }).click());

    expect(assignMutate).toHaveBeenCalledWith(
      { reference: "REC-AAA", riderId: "r1" },
      expect.objectContaining({ onSuccess: onClose })
    );
  });

  it("marks the current rider when swapping, and says who it is", () => {
    riders = [rider(), rider({ id: "r2", firstName: "Tunde" })];
    render(
      <AssignRiderDialog
        transaction={tx({ rider: { id: "r1", name: "Musa Bello", phone: "+2348011111111" } })}
        onClose={jest.fn()}
      />
    );

    expect(screen.getByRole("heading", { name: "Change rider" })).toBeInTheDocument();
    expect(screen.getByText(/Currently/)).toHaveTextContent("Musa Bello");
    expect(screen.getByText("Assigned")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Assign" })).toHaveLength(1);
  });

  it("shows why the server refused", () => {
    riders = [rider()];
    assignState = { isError: true, error: { message: "Musa Bello is not an approved rider" } };
    render(<AssignRiderDialog transaction={tx()} onClose={jest.fn()} />);

    expect(screen.getByText("Musa Bello is not an approved rider")).toBeInTheDocument();
  });

  it("points to adding a rider when there is nobody to pick", () => {
    render(<AssignRiderDialog transaction={tx()} onClose={jest.fn()} />);

    expect(screen.getByRole("link", { name: /Add a rider/ })).toHaveAttribute("href", "/admin/riders?add=1");
  });
});

// ─── Adding a rider ───────────────────────────────────────────────────────────

describe("AddRiderDialog", () => {
  const fill = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it("will not send without a name and phone", async () => {
    render(<AddRiderDialog onClose={jest.fn()} />);

    fireEvent.submit(screen.getByRole("button", { name: "Add rider" }).closest("form")!);

    expect(await screen.findAllByText("At least 2 letters")).toHaveLength(2);
    expect(createMutate).not.toHaveBeenCalled();
  });

  it("sends what was typed, leaving out an empty email and note", async () => {
    render(<AddRiderDialog onClose={jest.fn()} />);
    fill(/First name/, " Musa ");
    fill(/Last name/, "Bello");
    fill(/Phone number/, "0801 111 1111");
    act(() => screen.getByLabelText("Fleet / company").click());

    fireEvent.submit(screen.getByRole("button", { name: "Add rider" }).closest("form")!);

    await waitFor(() => expect(createMutate).toHaveBeenCalled());
    expect(createMutate.mock.calls[0][0]).toEqual({
      firstName: "Musa",
      lastName: "Bello",
      phoneNumber: "0801 111 1111",
      riderType: "COMPANY",
    });
  });

  it("shows the server's reason when it refuses", () => {
    createState = { isError: true, error: { message: "+2348011111111 already belongs to an account", fieldErrors: [] } };
    render(<AddRiderDialog onClose={jest.fn()} />);

    expect(screen.getByRole("alert")).toHaveTextContent("already belongs to an account");
  });
});

// ─── Transactions ─────────────────────────────────────────────────────────────

describe("Transactions — riders", () => {
  const row = (reference: string) => screen.getByText(reference).closest("tr")!;

  it("asks for a rider before a ready delivery can be dispatched", () => {
    transactions = [tx()];
    render(<AdminTransactionsPage />);

    const r = row("REC-AAA");
    expect(within(r).getByText("Needs a rider")).toBeInTheDocument();
    expect(within(r).getByRole("button", { name: /Assign rider/ })).toBeInTheDocument();
    expect(within(r).queryByRole("button", { name: /Dispatch/ })).not.toBeInTheDocument();
  });

  it("dispatches once there is a rider, who can still be changed", () => {
    transactions = [tx({ rider: { id: "r1", name: "Musa Bello", phone: "+2348011111111" } })];
    render(<AdminTransactionsPage />);

    const r = row("REC-AAA");
    expect(within(r).getByText("Musa Bello")).toBeInTheDocument();
    expect(within(r).getByRole("link", { name: /\+2348011111111/ })).toHaveAttribute("href", "tel:+2348011111111");
    act(() => within(r).getByRole("button", { name: /Dispatch/ }).click());
    expect(dispatchMutate).toHaveBeenCalledWith("REC-AAA");
    expect(within(r).getByRole("button", { name: "Change rider" })).toBeInTheDocument();
  });

  it("opens the picker from the row", () => {
    transactions = [tx()];
    riders = [rider()];
    render(<AdminTransactionsPage />);

    act(() => within(row("REC-AAA")).getByRole("button", { name: /Assign rider/ }).click());

    expect(screen.getByRole("dialog")).toHaveTextContent("Assign a rider");
  });

  it("never offers a rider for a pickup", () => {
    transactions = [tx({ fulfillmentType: "PICKUP" })];
    render(<AdminTransactionsPage />);

    const r = row("REC-AAA");
    expect(within(r).getByText("Pickup")).toBeInTheDocument();
    expect(within(r).queryByRole("button", { name: /rider/i })).not.toBeInTheDocument();
  });

  it("filters to deliveries that need a rider", () => {
    render(<AdminTransactionsPage />);

    act(() => screen.getByRole("button", { name: "Needs a rider" }).click());

    expect(transactionFilters).toMatchObject({ needsRider: true, status: undefined });
  });
});

describe("Transactions — storefront follow-up", () => {
  const row = (reference: string) => screen.getByText(reference).closest("tr")!;

  it("labels a storefront order, and says to call a buyer who isn't on the chat", () => {
    transactions = [
      tx({
        source: "STOREFRONT",
        buyerEmail: "ada@example.com",
        buyerOnChat: false,
      }),
    ];
    render(<AdminTransactionsPage />);

    const r = row("REC-AAA");
    expect(within(r).getByText("Storefront")).toBeInTheDocument();
    expect(within(r).getByText("ada@example.com")).toBeInTheDocument();
    expect(within(r).getByRole("link", { name: /Not on chat — call buyer/ })).toHaveAttribute(
      "href",
      "tel:+2348000000001"
    );
  });

  it("says nothing once the storefront buyer has signed in to the chat", () => {
    transactions = [tx({ source: "STOREFRONT", buyerOnChat: true })];
    render(<AdminTransactionsPage />);

    expect(within(row("REC-AAA")).queryByText(/Not on chat/)).not.toBeInTheDocument();
  });

  it("doesn't ask anyone to call about an order that was never paid", () => {
    transactions = [tx({ source: "STOREFRONT", buyerOnChat: false, status: "PENDING_PAYMENT", paidAt: null })];
    render(<AdminTransactionsPage />);

    expect(within(row("REC-AAA")).queryByText(/Not on chat/)).not.toBeInTheDocument();
  });

  it("flags a delivery stuck on its way, with how long it has been", () => {
    transactions = [
      tx({
        status: "DISPATCHED",
        rider: { id: "r1", name: "Musa Bello", phone: null },
        dispatchedAt: new Date(Date.now() - 4.2 * 3_600_000).toISOString(),
        stuck: true,
      }),
    ];
    render(<AdminTransactionsPage />);

    expect(within(row("REC-AAA")).getByText(/Stuck · 4h/)).toBeInTheDocument();
  });

  it("filters to stuck deliveries, and by where the order was placed", () => {
    render(<AdminTransactionsPage />);

    act(() => screen.getByRole("button", { name: "Stuck on its way" }).click());
    expect(transactionFilters).toMatchObject({ stuck: true, status: undefined });

    fireEvent.change(screen.getByRole("combobox", { name: "Where the order was placed" }), {
      target: { value: "STOREFRONT" },
    });
    expect(transactionFilters).toMatchObject({ stuck: true, source: "STOREFRONT" });
  });

  it("opens on the stuck filter from the alert's link", () => {
    window.history.replaceState(null, "", "/admin/transactions?stuck=true");
    try {
      render(<AdminTransactionsPage />);
      expect(transactionFilters).toMatchObject({ stuck: true });
      expect(screen.getByRole("button", { name: "Stuck on its way" })).toHaveAttribute("aria-pressed", "true");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });
});

describe("Transactions — Gokada", () => {
  const row = (reference: string) => screen.getByText(reference).closest("tr")!;
  const gokada = (over: Partial<NonNullable<AdminTransactionSummary["carrier"]>> = {}) => ({
    name: "GOKADA" as const,
    reference: "GK-1",
    state: "BOOKED",
    rawState: null,
    attempts: 1,
    bookedAt: "2026-10-06T09:05:00Z",
    courier: null,
    pickupCode: "1234",
    dropoffCode: "5678",
    trackingUrl: null,
    fee: 1200,
    feeSource: "QUOTE",
    ...over,
  });
  const oneVendor = [
    {
      orderId: "o1",
      vendorName: "Mama Put",
      status: "READY" as const,
      subtotal: 7000,
      vendorAmount: 6300,
      platformFee: 700,
      items: [],
    },
  ] as unknown as AdminTransactionSummary["vendors"];

  it("offers Gokada for a waiting delivery when Gokada is on", () => {
    gokadaPanel = { enabled: true, fake: false };
    transactions = [tx({ vendors: oneVendor })];
    render(<AdminTransactionsPage />);

    act(() => within(row("REC-AAA")).getByRole("button", { name: /Send to Gokada now/ }).click());
    expect(sendMutate).toHaveBeenCalledWith("REC-AAA");
  });

  it("doesn't offer Gokada while it is switched off", () => {
    transactions = [tx({ vendors: oneVendor })];
    render(<AdminTransactionsPage />);

    expect(within(row("REC-AAA")).queryByRole("button", { name: /Send to Gokada/ })).not.toBeInTheDocument();
  });

  it("shows Gokada finding a rider, without asking for one of ours", () => {
    gokadaPanel = { enabled: true, fake: false };
    transactions = [tx({ vendors: oneVendor, carrier: gokada() })];
    render(<AdminTransactionsPage />);

    const r = row("REC-AAA");
    expect(within(r).getByText("Gokada")).toBeInTheDocument();
    expect(within(r).getByText("Finding a rider")).toBeInTheDocument();
    expect(within(r).queryByRole("button", { name: /Assign rider/ })).not.toBeInTheDocument();
    expect(within(r).queryByRole("button", { name: /Send to Gokada/ })).not.toBeInTheDocument();
  });

  it("locks our riders out once Gokada's rider is named, and lets it be dispatched", () => {
    gokadaPanel = { enabled: true, fake: false };
    transactions = [
      tx({
        vendors: oneVendor,
        carrier: gokada({
          state: "ASSIGNED",
          courier: { name: "Tunde Gokada", phone: "+2348099999999", externalId: "GKR-7" },
        }),
      }),
    ];
    render(<AdminTransactionsPage />);

    const r = row("REC-AAA");
    expect(within(r).getByText("Tunde Gokada")).toBeInTheDocument();
    expect(within(r).queryByRole("button", { name: /Assign rider|Change rider/ })).not.toBeInTheDocument();
    expect(within(r).getByRole("button", { name: /Dispatch/ })).toBeInTheDocument();
  });

  it("shows the codes and the money, and takes it back before pickup", () => {
    gokadaPanel = { enabled: true, fake: false };
    transactions = [tx({ vendors: oneVendor, carrier: gokada(), deliveryFeeSource: "QUOTE" })];
    render(<AdminTransactionsPage />);

    act(() => screen.getByText("REC-AAA").click());

    expect(screen.getByText("1234")).toBeInTheDocument();
    expect(screen.getByText("5678")).toBeInTheDocument();
    const money = screen.getByText(/^Charged/).closest("div")!;
    expect(money).toHaveTextContent(/Charged ₦1,500.*Gokada ₦1,200.*\+₦300/);
    act(() => screen.getByRole("button", { name: /Take back from Gokada/ }).click());
    expect(takeBackMutate).toHaveBeenCalledWith("REC-AAA");
    expect(screen.queryByRole("button", { name: "Rider accepts" })).not.toBeInTheDocument();
  });

  it("can't take it back once Gokada's rider has it", () => {
    gokadaPanel = { enabled: true, fake: false };
    transactions = [tx({ vendors: oneVendor, carrier: gokada({ state: "PICKED_UP" }) })];
    render(<AdminTransactionsPage />);

    act(() => screen.getByText("REC-AAA").click());

    expect(screen.queryByRole("button", { name: /Take back/ })).not.toBeInTheDocument();
  });

  it("plays Gokada's rider on the fake", () => {
    gokadaPanel = { enabled: true, fake: true };
    transactions = [tx({ vendors: oneVendor, carrier: gokada() })];
    render(<AdminTransactionsPage />);

    act(() => screen.getByText("REC-AAA").click());
    act(() => screen.getByRole("button", { name: "Rider accepts" }).click());

    expect(fakeMutate).toHaveBeenCalledWith({ carrierReference: "GK-1", action: "assign" });
  });

  it("filters by carrier and by what Gokada gave up on", () => {
    render(<AdminTransactionsPage />);

    fireEvent.change(screen.getByRole("combobox", { name: "Who carries it" }), {
      target: { value: "GOKADA" },
    });
    expect(transactionFilters).toMatchObject({ carrier: "GOKADA" });

    act(() => screen.getByRole("button", { name: "Gokada booking failed" }).click());
    expect(transactionFilters).toMatchObject({ carrierIssue: "BOOKING_FAILED", status: undefined });

    act(() => screen.getByRole("button", { name: "Gokada found no rider" }).click());
    expect(transactionFilters).toMatchObject({ carrierIssue: "NO_RIDER" });
  });
});
