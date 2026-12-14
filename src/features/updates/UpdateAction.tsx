import { useSyncExternalStore } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import {
  PopoverPopup,
  PopoverRoot,
  PopoverTitle,
  PopoverTrigger,
} from "../../shared/design-system/ui/Popover";
import { DownloadIcon, InfoIcon } from "../../shared/design-system/icons";
import type { Updates } from "./updates";

/** Top-bar restart action, shown while a downloaded update is ready or
 * installing. A ready update whose feed lists its changes has a second half
 * that shows them. */
export function UpdateAction({ updates }: { updates: Updates }) {
  const status = useSyncExternalStore(
    updates.subscribe,
    updates.snapshot,
    updates.snapshot,
  );
  const { state } = status;
  if (state !== "ready" && state !== "installing") return null;
  const action = status.isOlder
    ? `Install older version ${status.version}`
    : `Update to ${status.version}`;
  // While busy, name the step so a newer release found on click is explained.
  const busy =
    state === "installing"
      ? {
          checking: "Checking for updates",
          downloading: `Downloading ${status.version}`,
          installing: "Updating Buzz",
        }[status.step]
      : null;
  const label = busy ?? `${action}. Buzz will restart.`;
  // The spinner hides the label, so it shows only for the install itself.
  const preparing = state === "installing" && status.step !== "installing";
  const install = (
    <Button
      type="button"
      size="sm"
      variant="prominent"
      aria-label={label}
      title={label}
      loading={state === "installing" && !preparing}
      disabled={preparing}
      focusableWhenDisabled={preparing || undefined}
      aria-busy={preparing || undefined}
      onClick={() => void updates.installAndRelaunch(status)}
    >
      <DownloadIcon size={16} />
      {busy ? `${busy}…` : action}
    </Button>
  );
  const changes = state === "ready" ? status.changes : undefined;
  if (!changes) return install;
  const title = `What’s new in ${status.version}`;
  return (
    <span
      data-buzz-ui=""
      className="buzz-split-button"
      data-variant="prominent"
    >
      {install}
      <PopoverRoot>
        <PopoverTrigger
          render={
            <IconButton
              size="sm"
              variant="prominent"
              aria-label={title}
              title={title}
              icon={<InfoIcon size={16} />}
            />
          }
        />
        <PopoverPopup align="end" size="wide">
          <PopoverTitle>{title}</PopoverTitle>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0 text-body-sm">
            {changes.map((change) => (
              <li key={`${change.version} ${change.url ?? change.title}`}>
                {change.url ? (
                  // A title wraps, which a link Button does not.
                  <a
                    className="hover:underline"
                    href={change.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {change.title}
                  </a>
                ) : (
                  change.title
                )}
              </li>
            ))}
          </ul>
        </PopoverPopup>
      </PopoverRoot>
    </span>
  );
}
