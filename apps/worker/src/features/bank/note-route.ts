import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
  BANK_TRANSACTION_NOTE_MAX_LENGTH,
  type BankTransactionNoteResponse,
} from "@taiwan-fin-hub/shared";
import { honoFactory } from "../../platform/hono";
import { jsonError } from "../../platform/http";
import { validationHook } from "../../platform/validation";
import { BankTransactionNotFoundError } from "./calculation-service";
import { setParts, setTransactionNote } from "./note-service";

const transactionNoteSchema = z.object({
  note: z.string().trim().max(BANK_TRANSACTION_NOTE_MAX_LENGTH),
});

export const bankNoteRoutes = honoFactory.createApp();

bankNoteRoutes.put(
  "/bank/transactions/:transactionId/note",
  zValidator(
    "json",
    transactionNoteSchema,
    validationHook("INVALID_REQUEST", "Transaction note is invalid."),
  ),
  async (c) => {
    try {
      const note = await setTransactionNote(
        c.env.DB,
        c.req.param("transactionId"),
        c.req.valid("json").note,
      );
      return c.json({ note } satisfies BankTransactionNoteResponse);
    } catch (error) {
      if (error instanceof BankTransactionNotFoundError) {
        return jsonError(
          "BANK_TRANSACTION_NOT_FOUND",
          "Bank transaction was not found.",
          404,
        );
      }
      throw error;
    }
  },
);

bankNoteRoutes.put(
  "/bank/transactions/:transactionId/split",
  zValidator(
    "json",
    z.object({
      amount: z.number().int().negative(),
      previous: z.string().max(100000).nullable(),
      parts: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(200),
            amount: z.number().int().positive(),
            categoryId: z.string().min(1).max(128),
            category: z.string().max(200),
            memo: z.string().trim().max(200),
          }),
        )
        .min(2)
        .max(20)
        .nullable(),
    }),
    validationHook("INVALID_REQUEST", "Invalid split."),
  ),
  async (c) => {
    const ok = await setParts(
      c.env.DB,
      c.req.param("transactionId"),
      c.req.valid("json"),
    );
    return ok
      ? c.json({ ok })
      : jsonError(
          "INVALID_REQUEST",
          "Recheck the transaction and categories.",
          400,
        );
  },
);
