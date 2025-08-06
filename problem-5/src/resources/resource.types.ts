export type CreateResourceDTO = {
    name: string;
    description?: string;
    status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
};
  
export type UpdateResourceDTO = Partial<CreateResourceDTO>;
  
export type ListFilters = {
    q?: string;              // name contains
    status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
    createdFrom?: string;    // ISO date
    createdTo?: string;      // ISO date
    page?: number;           // default 1
    pageSize?: number;       // default 10
};  