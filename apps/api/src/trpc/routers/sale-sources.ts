import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { isUniqueViolation } from '../../lib/prisma-errors';
import { adminProcedure, protectedProcedure, router } from '../trpc';

/**
 * "Qayerdan": the channels a customer can come from. Admins edit the list in Settings; every new sale picks one.
 * A source already used by a sale is archived instead of deleted, so old sales keep it.
 */
const nameSchema = z.string().trim().min(1, 'Nomi bo\'sh bo\'lmasin.').max(80);

const DUPLICATE_MESSAGE = 'Bu nom bilan manba allaqachon mavjud.';

export const saleSourcesRouter = router({
  list: protectedProcedure
    .input(z.object({ includeArchived: z.boolean().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const sources = await ctx.db.saleSource.findMany({
        where: { tenantId: ctx.tenantId, ...(input?.includeArchived ? {} : { isActive: true }) },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          name: true,
          sortOrder: true,
          isActive: true,
          _count: { select: { incomes: true } },
        },
      });

      return sources.map(({ _count, ...source }) => ({ ...source, saleCount: _count.incomes }));
    }),

  create: adminProcedure
    .input(z.object({ name: nameSchema }))
    .mutation(async ({ ctx, input }) => {
      const last = await ctx.db.saleSource.findFirst({
        where: { tenantId: ctx.tenantId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });

      try {
        return await ctx.db.saleSource.create({
          data: { tenantId: ctx.tenantId, name: input.name, sortOrder: (last?.sortOrder ?? -1) + 1 },
          select: { id: true, name: true, sortOrder: true, isActive: true },
        });
      } catch (error) {
        if (isUniqueViolation(error)) throw new TRPCError({ code: 'CONFLICT', message: DUPLICATE_MESSAGE });
        throw error;
      }
    }),

  update: adminProcedure
    .input(z.object({ id: z.string().uuid(), name: nameSchema.optional(), isActive: z.boolean().optional() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.saleSource.findFirst({ where: { id: input.id, tenantId: ctx.tenantId }, select: { id: true } });
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Manba topilmadi.' });

      try {
        return await ctx.db.saleSource.update({
          where: { id: existing.id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: { id: true, name: true, sortOrder: true, isActive: true },
        });
      } catch (error) {
        if (isUniqueViolation(error)) throw new TRPCError({ code: 'CONFLICT', message: DUPLICATE_MESSAGE });
        throw error;
      }
    }),

  /** Swaps a source with its neighbour in the dropdown order. */
  move: adminProcedure
    .input(z.object({ id: z.string().uuid(), direction: z.enum(['up', 'down']) }))
    .mutation(async ({ ctx, input }) => {
      const sources = await ctx.db.saleSource.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true },
      });
      const index = sources.findIndex((source) => source.id === input.id);
      if (index < 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'Manba topilmadi.' });
      const target = input.direction === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= sources.length) return { moved: false };

      const ordered = sources.map((source) => source.id);
      ordered.splice(target, 0, ...ordered.splice(index, 1));
      // Renumber everything: older rows may share a sortOrder.
      await ctx.db.$transaction(
        ordered.map((id, sortOrder) => ctx.db.saleSource.update({ where: { id }, data: { sortOrder } })),
      );
      return { moved: true };
    }),

  /** Deletes an unused source; a source some sale already points at is archived instead. */
  remove: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.saleSource.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        select: { id: true, _count: { select: { incomes: true } } },
      });
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Manba topilmadi.' });

      if (existing._count.incomes > 0) {
        await ctx.db.saleSource.update({ where: { id: existing.id }, data: { isActive: false } });
        return { archived: true };
      }

      await ctx.db.saleSource.delete({ where: { id: existing.id } });
      return { archived: false };
    }),
});
