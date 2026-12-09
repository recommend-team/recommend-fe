"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  actOnFakeGokada,
  assignRider,
  completeTransaction,
  dispatchTransaction,
  getAdminTransactions,
  getGokadaPanel,
  getTransactionHistory,
  overrideTransactionStatus,
  refundTransaction,
  sendToGokada,
  takeBackFromGokada,
  verifyAdminTransaction,
} from "@/services";
import { ApiError } from "@/lib/api";
import type {
  AdminStatusEvent,
  AdminTransactionSummary,
  FakeGokadaAction,
  GokadaPanel,
  PaginatedResult,
  TransactionListFilters,
} from "@/types";
import { queryKeys } from "./queryKeys";

export function useAdminTransactions(filters: TransactionListFilters = {}) {
  return useQuery<PaginatedResult<AdminTransactionSummary>>({
    queryKey: queryKeys.adminTransactions(filters),
    queryFn: () => getAdminTransactions(filters),
    staleTime: 1000 * 30,
  });
}

export function useVerifyTransaction() {
  const queryClient = useQueryClient();

  return useMutation<AdminTransactionSummary, ApiError, string>({
    mutationFn: verifyAdminTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "transactions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    },
  });
}

/**
 * The lifecycle actions, all invalidating the same lists.
 *
 * A checkout moving can move its vendor orders with it — completion does — so patching
 * the cache by hand would drift from what the server actually did.
 */
function useLifecycleAction<TInput>(
  action: (input: TInput) => Promise<AdminTransactionSummary>
) {
  const queryClient = useQueryClient();

  return useMutation<AdminTransactionSummary, ApiError, TInput>({
    mutationFn: action,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "transactions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      // Assigning, dispatching and delivering all move a rider's counts.
      queryClient.invalidateQueries({ queryKey: ["admin", "riders"] });
    },
  });
}

/** Put a rider on a delivery, or swap the one on it. Required before dispatch. */
export function useAssignRider() {
  return useLifecycleAction(assignRider);
}

export function useDispatchTransaction() {
  return useLifecycleAction(dispatchTransaction);
}

export function useCompleteTransaction() {
  return useLifecycleAction(completeTransaction);
}

export function useOverrideTransactionStatus() {
  return useLifecycleAction(overrideTransactionStatus);
}

/**
 * Record a refund paid outside the system. It can take money back from a vendor, so the
 * vendor pages refresh too.
 */
export function useRefundTransaction() {
  const queryClient = useQueryClient();

  return useMutation<
    AdminTransactionSummary,
    ApiError,
    Parameters<typeof refundTransaction>[0]
  >({
    mutationFn: refundTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "transactions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "vendors"] });
    },
  });
}

/** Fetched only when the history panel is actually open. */
export function useTransactionHistory(reference: string | null) {
  return useQuery<AdminStatusEvent[]>({
    queryKey: ["admin", "transactions", "history", reference],
    queryFn: () => getTransactionHistory(reference!),
    enabled: !!reference,
  });
}

/** "Send to Gokada now". */
export function useSendToGokada() {
  return useLifecycleAction(sendToGokada);
}

/** Cancel the Gokada booking so one of our riders can take it — before pickup only. */
export function useTakeBackFromGokada() {
  return useLifecycleAction(takeBackFromGokada);
}

/** The dashboard's Gokada panel. Refreshed every minute, as the server reads the wallet. */
export function useGokadaPanel() {
  return useQuery<GokadaPanel>({
    queryKey: ["admin", "gokada"],
    queryFn: getGokadaPanel,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

/**
 * Staging only: a fake Gokada step. Its webhook arrives a moment later and the server
 * applies it, so the list is refreshed now and again shortly after.
 */
export function useFakeGokadaAction() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["admin", "transactions"] });

  return useMutation<
    unknown,
    ApiError,
    { carrierReference: string; action: FakeGokadaAction }
  >({
    mutationFn: actOnFakeGokada,
    onSuccess: () => {
      void refresh();
      setTimeout(() => void refresh(), 1500);
    },
  });
}
