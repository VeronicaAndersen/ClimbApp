import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { CompetitionResponse } from "@/types";
import { useAllCompetitions } from "@/hooks/useAllCompetitions";
import {
  myRegistrationsKey,
  useMyRegistrations,
  type RegistrationsByCompetition,
} from "@/hooks/useMyRegistrations";

interface UseCompetitionsResult {
  competitions: CompetitionResponse[];
  loading: boolean;
  error: string | null;
  /** Whether the climber is registered, for every listed competition. */
  registrationStatus: Record<number, boolean>;
  /**
   * Whether `registrationStatus` can be trusted, for every listed competition.
   * False for all while the registrations have not loaded (loading, or the
   * first request failed), and for one competition when the reload after
   * registering or withdrawing failed, until a newer list loads.
   */
  registrationStatusKnown: Record<number, boolean>;
  /** Level and approval of the climber's registrations, keyed by competition id. */
  registrations: RegistrationsByCompetition;
  checkingRegistration: Record<number, boolean>;
  /**
   * Reloads the climber's registrations after registering or withdrawing.
   * Never rejects: if the reload fails, that competition's status becomes
   * unknown and `error` says so.
   */
  refreshRegistrationStatus: (competitionId: number) => Promise<void>;
  refetch: () => Promise<void>;
}

/**
 * Competitions with the signed-in climber's registrations: two requests in
 * total, however many competitions there are. If the registrations fail to
 * load, the registration status is unknown (`registrationStatusKnown` is
 * false) and `error` says so.
 */
export function useCompetitions(refreshKey?: number): UseCompetitionsResult {
  const queryClient = useQueryClient();
  const competitionsQuery = useAllCompetitions(refreshKey);
  const registrationsQuery = useMyRegistrations();
  const { competitions } = competitionsQuery;
  const { registrations, available, updatedAt } = registrationsQuery;

  /**
   * Competitions whose reload failed after a change, with when the list they
   * still show was loaded. Only a newer list makes their status known again.
   */
  const [staleSince, setStaleSince] = useState<Record<number, number>>({});

  const registrationStatus = useMemo(
    () => Object.fromEntries(competitions.map((comp) => [comp.id, comp.id in registrations])),
    [competitions, registrations]
  );

  const registrationStatusKnown = useMemo(
    () =>
      Object.fromEntries(
        competitions.map((comp) => {
          const failedAt = staleSince[comp.id];
          return [comp.id, available && (failedAt === undefined || updatedAt > failedAt)];
        })
      ),
    [competitions, available, updatedAt, staleSince]
  );

  const [checkingRegistration, setCheckingRegistration] = useState<Record<number, boolean>>({});

  const refreshRegistrationStatus = useCallback(
    async (competitionId: number) => {
      setCheckingRegistration((prev) => ({ ...prev, [competitionId]: true }));
      try {
        // Refetches the mounted query and waits for it; the failure also lands in `error`.
        await queryClient.invalidateQueries(
          { queryKey: myRegistrationsKey },
          { throwOnError: true }
        );
      } catch {
        // The kept list predates the change, so it cannot tell this competition's status.
        const shownSince = queryClient.getQueryState(myRegistrationsKey)?.dataUpdatedAt ?? 0;
        setStaleSince((prev) => ({ ...prev, [competitionId]: shownSince }));
      } finally {
        setCheckingRegistration((prev) => ({ ...prev, [competitionId]: false }));
      }
    },
    [queryClient]
  );

  const { refetch: refetchCompetitions } = competitionsQuery;
  const { refetch: refetchRegistrations } = registrationsQuery;
  const refetch = useCallback(async () => {
    await Promise.all([refetchCompetitions(), refetchRegistrations()]);
  }, [refetchCompetitions, refetchRegistrations]);

  return {
    competitions,
    loading: competitionsQuery.loading || registrationsQuery.loading,
    error: competitionsQuery.error ?? registrationsQuery.error,
    registrationStatus,
    registrationStatusKnown,
    registrations,
    checkingRegistration,
    refreshRegistrationStatus,
    refetch,
  };
}
