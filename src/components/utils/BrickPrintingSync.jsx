import { useCallback, useEffect, useState } from "react";
import api from "@/api/api";
import { toast } from "@/utils/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// A first send can be large, so allow longer than the default API timeout.
const SEND_TIMEOUT_MS = 5 * 60 * 1000;

const when = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "never";

export default function BrickPrintingSync() {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/brick-sync");
      setStatus(res.data?.data);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not load brick printing",
      );
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (request) => {
    setBusy(true);
    try {
      const res = await request();
      setStatus(res.data?.data);
      toast.success(res.data?.message);
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
      load();
    } finally {
      setBusy(false);
    }
  };

  if (!status) return null;

  const last = status.lastResult;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          Brick printing
          <Badge variant={status.enabled ? "default" : "secondary"}>
            {status.enabled ? "On" : "Off"}
          </Badge>
        </CardTitle>
        <div className="flex gap-2">
          {status.enabled && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                act(() =>
                  api.post("/brick-sync/run", {}, { timeout: SEND_TIMEOUT_MS }),
                )
              }
            >
              Send now
            </Button>
          )}
          <Button
            variant={status.enabled ? "destructive" : "default"}
            disabled={busy || (!status.enabled && !status.configured)}
            onClick={() =>
              act(() => api.patch("/brick-sync", { enabled: !status.enabled }))
            }
          >
            {status.enabled ? "Turn off" : "Turn on"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <p>
          When on, new successful donations of ₹
          {status.minAmount.toLocaleString("en-IN")} or more are sent to DRM
          for brick printing every {status.intervalHours} hours. Donations made
          while it is off are not sent.
        </p>
        {!status.configured && (
          <p className="text-destructive">
            The DRM API key is not set on the server.
          </p>
        )}
        {status.enabled && (
          <p>
            Waiting to send: {status.waiting} · Waiting for a receipt number:{" "}
            {status.awaitingReceipt} · Next send: {when(status.nextRunAt)}
          </p>
        )}
        {status.lastRunAt && (
          <p>
            Last send: {when(status.lastRunAt)} · {last?.added ?? 0} added,{" "}
            {last?.duplicates ?? 0} already in DRM, {last?.failed ?? 0} refused
            {last?.error && (
              <span className="text-destructive"> · {last.error}</span>
            )}
          </p>
        )}
        {status.problems?.length > 0 && (
          <ul className="max-h-40 overflow-y-auto rounded-md border p-2">
            {status.problems.map((item) => (
              <li key={item.id}>
                <span className="text-foreground">{item.donorName}</span> (₹
                {item.amount.toLocaleString("en-IN")}): {item.error}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
