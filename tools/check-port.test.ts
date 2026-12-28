import { createServer, type AddressInfo, type Server } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { isPortTaken, portTakenMessage } from "./check-port.ts";

let server: Server | undefined;

function listen(host: string): Promise<number> {
  const created = createServer();
  server = created;
  return new Promise((resolve, reject) => {
    created.once("error", reject);
    created.listen(0, host, () => {
      resolve((created.address() as AddressInfo).port);
    });
  });
}

function close(): Promise<void> {
  return new Promise((resolve) => {
    if (!server?.listening) {
      resolve();
      return;
    }
    server.close(() => {
      resolve();
    });
  });
}

afterEach(close);

describe("isPortTaken", () => {
  it.each(["127.0.0.1", "::1", "0.0.0.0"])("detects a server listening on %s", async (host) => {
    const port = await listen(host);
    expect(await isPortTaken(port)).toBe(true);
  });

  it("reports a port as free after its server closes", async () => {
    const port = await listen("127.0.0.1");
    await close();
    expect(await isPortTaken(port)).toBe(false);
  });
});

describe("portTakenMessage", () => {
  it("names the port, the address and what to do", () => {
    const message = portTakenMessage(4190);
    expect(message).toContain("A porta 4190 já está em uso");
    expect(message).toContain("http://localhost:4190");
    expect(message).toContain("feche");
  });
});
