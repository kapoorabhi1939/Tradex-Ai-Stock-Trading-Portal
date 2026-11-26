"use client";
import { ActionForm } from "./action-form";
import { manageDailyCall } from "@/app/actions/daily-calls";
import {
  callStatuses,
  callStatusLabels,
  type DailyCall,
} from "@/lib/daily-calls";

export function DailyCallEditor({ call }: { call?: DailyCall }) {
  return (
    <ActionForm
      action={manageDailyCall}
      label={call ? "Save changes" : "Create call"}
      className="call-form"
    >
      <div key={call?.updated_at ?? "new"}>
        <input type="hidden" name="operation" value="save" />
        {call && <input type="hidden" name="id" value={call.id} />}
        <div className="call-form-grid">
          <label>
            Ticker
            <input
              name="symbol"
              defaultValue={call?.symbol}
              maxLength={15}
              placeholder="AAPL"
              required
            />
          </label>
          <label>
            Direction
            <select name="direction" defaultValue={call?.direction ?? "long"}>
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </label>
          <label className="call-form-wide">
            Title
            <input
              name="title"
              defaultValue={call?.title}
              maxLength={120}
              required
            />
          </label>
          {(
            [
              ["entry_price_low", "Entry low", call?.entry_price_low, true],
              ["entry_price_high", "Entry high", call?.entry_price_high, true],
              ["target_price", "Target price", call?.target_price, true],
              [
                "secondary_target_price",
                "Second target (optional)",
                call?.secondary_target_price,
                false,
              ],
              ["stop_loss", "Stop loss", call?.stop_loss, true],
            ] as const
          ).map(([name, label, value, required]) => (
            <label key={name}>
              {label} (USD)
              <input
                type="number"
                name={name}
                defaultValue={value ?? ""}
                min="0.000001"
                max="1000000"
                step="0.000001"
                required={required}
              />
            </label>
          ))}
          <label>
            Confidence % (optional)
            <input
              type="number"
              name="confidence"
              defaultValue={call?.confidence ?? ""}
              min={0}
              max={100}
              step={1}
            />
          </label>
          <label>
            Status
            <select name="status" defaultValue={call?.status ?? "active"}>
              {callStatuses.map((status) => (
                <option key={status} value={status}>
                  {callStatusLabels[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="call-form-wide">
            Notes
            <textarea
              name="notes"
              defaultValue={call?.notes}
              rows={4}
              maxLength={5000}
              placeholder="Thesis, execution conditions and risks…"
            />
          </label>
        </div>
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="published"
            defaultChecked={call?.published ?? false}
          />
          Publish to authenticated users
        </label>
        <p className="muted">
          Long: target above entry, stop below. Short: target below entry, stop
          above. Publishing makes the full call visible to all signed-in users.
        </p>
      </div>
    </ActionForm>
  );
}
