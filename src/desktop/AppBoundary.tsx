import { Component, type ReactNode } from "react";
import { describeError, logError } from "../services/diagnostics/errors.ts";
import { Button, Message } from "../shared/components/controls.tsx";
import { SpilledCupObject } from "../shared/components/objects.tsx";
import { errorMessages } from "../shared/errors.ts";

type Props = { appId: string; children: ReactNode };

/** A failure in one window must not take the desktop down. */
export class AppBoundary extends Component<Props, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override componentDidCatch(error: unknown) {
    logError("APP_CRASH", `${this.props.appId} ${describeError(error)}`);
  }

  override render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <Message art={SpilledCupObject}>
        <div role="alert">
          <p>{errorMessages.applicationFailed.title}</p>
          <p className="max-w-sm">{errorMessages.applicationFailed.body}</p>
        </div>
        <Button
          tone="primary"
          onClick={() => {
            this.setState({ hasFailed: false });
          }}
        >
          Abrir de novo
        </Button>
      </Message>
    );
  }
}
