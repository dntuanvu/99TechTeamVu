import { Router, Request, Response, NextFunction } from "express";
import { PrismaClient } from "@prisma/client";
import { CreateResourceDTO, UpdateResourceDTO, ListFilters } from "./resource.types";

const prisma = new PrismaClient();
export const resourceRouter = Router();

/**
 * Create a resource
 * POST /resources
 * body: { name: string; description?: string; status?: ResourceStatus }
 */
resourceRouter.post("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, description, status } = req.body as CreateResourceDTO;
    if (!name || typeof name !== "string") {
      return res.status(400).json({ message: "name is required (string)" });
    }
    const created = await prisma.resource.create({
      data: {
        name,
        description,
        status: (status) ?? "ACTIVE"
      }
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

/**
 * List resources with basic filters
 * GET /resources?q=&status=&createdFrom=&createdTo=&page=&pageSize=
 */
resourceRouter.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      q,
      status,
      createdFrom,
      createdTo,
      page = "1",
      pageSize = "10"
    } = req.query as unknown as ListFilters;

    const pageNum = Math.max(parseInt(String(page), 10) || 1, 1);
    const pageSizeNum = Math.min(Math.max(parseInt(String(pageSize), 10) || 10, 1), 100);

    const where: any = {};

    if (q) {
      // SQLite-compatible: no `mode: 'insensitive'`
      where.name = { contains: q };
    }

    if (status && ["ACTIVE", "INACTIVE", "ARCHIVED"].includes(status)) {
      where.status = status;
    }

    if (createdFrom || createdTo) {
      where.createdAt = {};
      if (createdFrom) where.createdAt.gte = new Date(createdFrom);
      if (createdTo) where.createdAt.lte = new Date(createdTo);
    }

    const [items, total] = await Promise.all([
      prisma.resource.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (pageNum - 1) * pageSizeNum,
        take: pageSizeNum,
      }),
      prisma.resource.count({ where }),
    ]);


    res.json({
      data: items,
      pagination: {
        page: pageNum,
        pageSize: pageSizeNum,
        total,
        totalPages: Math.ceil(total / pageSizeNum)
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Get details
 * GET /resources/:id
 */
resourceRouter.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ message: "Invalid id" });

    const item = await prisma.resource.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ message: "Not found" });

    res.json(item);
  } catch (err) {
    next(err);
  }
});

/**
 * Update details (partial)
 * PATCH /resources/:id
 */
resourceRouter.patch("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ message: "Invalid id" });

    const payload = req.body as UpdateResourceDTO;
    if (payload.status && !["ACTIVE", "INACTIVE", "ARCHIVED"].includes(payload.status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const updated = await prisma.resource.update({
      where: { id },
      data: {
        ...(payload.name !== undefined && { name: payload.name }),
        ...(payload.description !== undefined && { description: payload.description }),
        ...(payload.status !== undefined && { status: payload.status as any })
      }
    });

    res.json(updated);
  } catch (err: any) {
    if (err.code === "P2025") return res.status(404).json({ message: "Not found" }); // Prisma: record not found
    next(err);
  }
});

/**
 * Delete resource
 * DELETE /resources/:id
 */
resourceRouter.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ message: "Invalid id" });

    await prisma.resource.delete({ where: { id } });
    res.status(204).send();
  } catch (err: any) {
    if (err.code === "P2025") return res.status(404).json({ message: "Not found" });
    next(err);
  }
});
