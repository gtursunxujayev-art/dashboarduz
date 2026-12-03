import { courseCategoryLabel, courseTypeCategorySchema } from '@dashboarduz/shared';
import { z } from 'zod';

import { describeCourse, loadActiveCourseCatalog } from '../../../services/course-sales/catalog';
import { activeSalesWhere, resolveCourseSalesManagerScope } from '../../../services/course-sales/queries';
import { protectedProcedure } from '../../trpc';

export const courseSalesOptionProcedures = {
  options: protectedProcedure.query(async ({ ctx }) => {
    const courses = await loadActiveCourseCatalog({ db: ctx.db, tenantId: ctx.tenantId });

    return {
      courses: courses.map((course) => ({ ...course, ...describeCourse(course) })),
    };
  }),
  typeOptions: protectedProcedure
    .input(
      z.object({
        category: courseTypeCategorySchema,
      }),
    )
    .query(async ({ ctx, input }) => {
      const [courses, scopedManagerUserIds] = await Promise.all([
        loadActiveCourseCatalog({ db: ctx.db, tenantId: ctx.tenantId, category: input.category }),
        resolveCourseSalesManagerScope(ctx),
      ]);
      const courseIds = courses.map((course) => course.id);
      // Managers filter: everyone with an active sale of this course type that the caller may see.
      const managerSales = courseIds.length
        ? await ctx.db.income.findMany({
            where: activeSalesWhere({ tenantId: ctx.tenantId, scopedManagerUserIds, filters: [{ courseId: { in: courseIds } }] }),
            distinct: ['managerUserId'],
            select: { manager: { select: { id: true, name: true, username: true } } },
          })
        : [];
      const managers = managerSales
        .map(({ manager }) => ({ id: manager.id, name: manager.name || manager.username || manager.id }))
        .sort((a, b) => a.name.localeCompare(b.name, 'uz'));

      return {
        category: input.category,
        categoryLabel: courseCategoryLabel(input.category),
        courses: courses.map((course) => ({ ...course, ...describeCourse(course) })),
        managers,
      };
    }),
};
