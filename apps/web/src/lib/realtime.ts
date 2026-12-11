import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { collection, doc, onSnapshot, query, where, type Unsubscribe } from "firebase/firestore";
import { getDb } from "./firebase";
import { isFirebaseConfigured } from "./config";
import { useAuth } from "./auth";

export interface RealtimeState {
  /** Ascoltatori Firestore attivi. */
  listening: number;
  /** Un ascoltatore non è partito o è stato rifiutato dalle regole. */
  failed: boolean;
}

type Subscribe = (onNext: () => void, onError: (error: Error) => void) => Unsubscribe;

function warn(event: string, error: Error): void {
  console.warn(event, error.message);
}

/**
 * Ascolta i dati dell'account collegato e ricarica le schermate appena cambiano.
 * Il telefono e il computer usano lo stesso uid Google, quindi vedono le stesse
 * modifiche nello stesso momento.
 */
export function useRealtimeSync(): RealtimeState {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState<RealtimeState>({ listening: 0, failed: false });
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid || !isFirebaseConfigured) {
      setState({ listening: 0, failed: false });
      return;
    }
    const db = getDb();
    const unsubs: Unsubscribe[] = [];
    let listening = 0;
    let failed = false;
    const publish = () => setState({ listening, failed });

    const add = (name: string, keys: string[][], subscribe: Subscribe) => {
      try {
        unsubs.push(
          subscribe(
            () => {
              for (const key of keys) void queryClient.invalidateQueries({ queryKey: key });
            },
            (error) => {
              failed = true;
              warn(`realtime_${name}_failed`, error);
              publish();
            },
          ),
        );
        listening += 1;
      } catch (error) {
        failed = true;
        warn(`realtime_${name}_failed`, error as Error);
      }
    };

    add("batches", [["batches"]], (onNext, onError) =>
      onSnapshot(query(collection(db, "batches"), where("ownerUid", "==", uid)), onNext, onError),
    );
    add("posts", [["posts"], ["snapshots"], ["batch"]], (onNext, onError) =>
      onSnapshot(query(collection(db, "scheduledPosts"), where("ownerUid", "==", uid)), onNext, onError),
    );
    add("profile", [["profile"]], (onNext, onError) => onSnapshot(doc(db, "users", uid), onNext, onError));
    add("account", [["account"]], (onNext, onError) => onSnapshot(doc(db, "appUsers", uid), onNext, onError));
    add("instagram", [["ig"]], (onNext, onError) => onSnapshot(doc(db, "igAccounts", uid), onNext, onError));

    publish();
    return () => {
      for (const unsubscribe of unsubs) unsubscribe();
    };
  }, [uid, queryClient]);

  return state;
}

/** Ascolta un lotto e le sue varianti mentre la pagina di dettaglio è aperta. */
export function useBatchSync(batchId: string | undefined): void {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!batchId || !user || !isFirebaseConfigured) return;
    const db = getDb();
    const keys: string[][] = [["batch", batchId], ["posts", batchId], ["previews", batchId]];
    const refresh = () => {
      for (const key of keys) void queryClient.invalidateQueries({ queryKey: key });
    };
    const unsubs: Unsubscribe[] = [
      onSnapshot(doc(db, "batches", batchId), refresh, (error) => warn("realtime_batch_failed", error)),
      onSnapshot(collection(db, `batches/${batchId}/variants`), refresh, (error) =>
        warn("realtime_variants_failed", error),
      ),
    ];
    return () => {
      for (const unsubscribe of unsubs) unsubscribe();
    };
  }, [batchId, user?.uid, queryClient]);
}
