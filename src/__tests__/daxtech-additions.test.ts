/**
 * Tests for the time-entry placement/deduct/billable fields, project ticket
 * update, service note edit and schedule entry delete.
 */

import { describe, it, expect, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CwManageClient } from "../api-client.js";
import { buildCreateTimeEntryBody } from "../tools/time-entries.js";
import { registerProjectTools } from "../tools/projects.js";
import { registerScheduleTools } from "../tools/schedule.js";
import { registerTicketTools } from "../tools/tickets.js";

type Handler = (input: Record<string, unknown>) => Promise<unknown>;

function capture(
  register: (server: McpServer, client: CwManageClient) => void,
  client: Partial<CwManageClient>,
): Map<string, Handler> {
  const tools = new Map<string, Handler>();
  const server = {
    tool(name: string, ...rest: unknown[]) {
      tools.set(name, rest[rest.length - 1] as Handler);
    },
    registerTool() {},
  };
  register(server as unknown as McpServer, client as CwManageClient);
  return tools;
}

describe("buildCreateTimeEntryBody", () => {
  const base = {
    chargeToType: "ServiceTicket" as const,
    chargeToId: 1,
    memberId: 2,
    timeStart: "2026-12-02T16:00:00Z",
  };

  it("omits placement, deduct and billable fields unless provided", () => {
    const body = buildCreateTimeEntryBody(base);
    for (const key of [
      "addToDetailDescriptionFlag",
      "addToInternalAnalysisFlag",
      "addToResolutionFlag",
      "hoursDeduct",
      "billableOption",
    ]) {
      expect(body).not.toHaveProperty(key);
    }
  });

  it("sends placement flags including false, deduct and billable", () => {
    const body = buildCreateTimeEntryBody({
      ...base,
      addToDetailDescriptionFlag: false,
      addToInternalAnalysisFlag: true,
      addToResolutionFlag: false,
      hoursDeduct: -1.73,
      billableOption: "DoNotBill",
    });
    expect(body).toMatchObject({
      addToDetailDescriptionFlag: false,
      addToInternalAnalysisFlag: true,
      addToResolutionFlag: false,
      hoursDeduct: -1.73,
      billableOption: "DoNotBill",
    });
  });
});

describe("new write tools", () => {
  it("cw_update_project_ticket patches the project ticket", async () => {
    const patch = vi.fn().mockResolvedValue({ id: 9 });
    const tools = capture(registerProjectTools, { patch } as Partial<CwManageClient>);
    const ops = [{ op: "replace", path: "status/id", value: 5 }];
    await tools.get("cw_update_project_ticket")!({ id: 9, operations: ops });
    expect(patch).toHaveBeenCalledWith("/project/tickets/9", ops);
  });

  it("cw_update_ticket_note patches the service ticket note", async () => {
    const patch = vi.fn().mockResolvedValue({ id: 3 });
    const tools = capture(registerTicketTools, { patch } as Partial<CwManageClient>);
    const ops = [{ op: "replace", path: "text", value: "- Updated" }];
    await tools.get("cw_update_ticket_note")!({ ticketId: 7, noteId: 3, operations: ops });
    expect(patch).toHaveBeenCalledWith("/service/tickets/7/notes/3", ops);
  });

  it("cw_delete_schedule_entry deletes the entry by id", async () => {
    const del = vi.fn().mockResolvedValue(undefined);
    const tools = capture(registerScheduleTools, { delete: del } as Partial<CwManageClient>);
    const result = (await tools.get("cw_delete_schedule_entry")!({ id: 42 })) as {
      content: { text: string }[];
    };
    expect(del).toHaveBeenCalledWith("/schedule/entries/42");
    expect(JSON.parse(result.content[0].text)).toEqual({ id: 42, deleted: true });
  });

  it("cw_delete_ticket deletes a ticket with no time entries", async () => {
    const get = vi.fn().mockResolvedValue([]);
    const del = vi.fn().mockResolvedValue(undefined);
    const tools = capture(registerTicketTools, { get, delete: del } as Partial<CwManageClient>);
    const result = (await tools.get("cw_delete_ticket")!({ id: 77 })) as { content: { text: string }[] };
    expect(get).toHaveBeenCalledWith("/time/entries", expect.objectContaining({ conditions: 'chargeToType="ServiceTicket" and chargeToId=77' }));
    expect(del).toHaveBeenCalledWith("/service/tickets/77");
    expect(JSON.parse(result.content[0].text)).toEqual({ id: 77, deleted: true });
  });

  it("cw_delete_ticket refuses when time entries exist", async () => {
    const get = vi.fn().mockResolvedValue([{ id: 1 }]);
    const del = vi.fn();
    const tools = capture(registerTicketTools, { get, delete: del } as Partial<CwManageClient>);
    const result = (await tools.get("cw_delete_ticket")!({ id: 78 })) as { isError?: boolean };
    expect(result.isError).toBe(true);
    expect(del).not.toHaveBeenCalled();
  });
});
