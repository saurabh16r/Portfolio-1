import { queryOptions } from "@tanstack/react-query";
import { type Project } from "@/data/projects";
import { api } from "@/services/api";

type LiveProject = Project & {
  _id?: string;
  audience?: "freelance" | "both";
  portalTitle?: string;
};

export const caseStudyListOptions = queryOptions({
  queryKey: ["case-studies", "freelance"],
  queryFn: ({ signal }): Promise<LiveProject[]> => api.get("/case-studies?status=published&audience=freelance", { signal }),
  staleTime: 30_000,
  retry: false,
});

export function caseStudyOptions(slug: string) {
  return queryOptions({
    queryKey: ["case-study", slug],
    queryFn: ({ signal }): Promise<LiveProject> => api.get(`/case-studies/${encodeURIComponent(slug)}`, { signal }),
    staleTime: 30_000,
    retry: false,
  });
}
