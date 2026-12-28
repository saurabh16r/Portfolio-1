import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ExternalLink, Github, Eye } from "lucide-react";
import { type Project } from "@/data/projects";

interface CaseStudyHeroProps {
  project: Project;
  enteringThroughPortal: boolean;
}

export function CaseStudyHero({ project, enteringThroughPortal }: CaseStudyHeroProps) {
  return (
    <section className="px-5 pb-14 pt-28 sm:px-8 sm:pb-20 sm:pt-36 lg:px-12 bg-transparent">
      <div className="mx-auto max-w-7xl min-w-0">
        <div className="mb-6 sm:mb-8">
          <Link
            to="/work"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#666] hover:text-white transition-colors"
          >
            <ArrowLeft size={14} /> Back to Work
          </Link>
        </div>

        <div className="grid gap-8 sm:gap-12 lg:grid-cols-[1.3fr_0.7fr] min-w-0">
          <motion.div
            initial={enteringThroughPortal ? false : { opacity: 0, y: 35 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="min-w-0"
          >
            <span className="inline-block text-[0.7rem] uppercase tracking-[0.35em] text-accent bg-accent/5 px-3 py-1.5 rounded-full border border-accent/10">
              {project.category}
            </span>
            <h1 className="mt-6 font-display font-medium text-[clamp(2rem,8.5vw,5.5rem)] uppercase leading-[0.95] tracking-tight text-white break-words [overflow-wrap:anywhere]">
              {project.title}
            </h1>
            <p className="mt-6 sm:mt-8 text-base sm:text-lg lg:text-xl leading-7 sm:leading-8 text-white max-w-2xl break-words">
              {project.intro}
            </p>
          </motion.div>

          <motion.div
            initial={enteringThroughPortal ? false : { opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="min-w-0 w-full rounded-[1.5rem] sm:rounded-[2rem] border border-white/10 bg-card p-6 sm:p-8 h-fit self-center"
          >
            <h3 className="text-[0.7rem] uppercase tracking-[0.3em] text-[#666] mb-6">Details</h3>
            <div className="space-y-5 text-sm">
              <div className="flex items-start justify-between gap-6 border-b border-white/5 pb-3">
                <span className="shrink-0 text-[#666]">Year</span>
                <span className="text-right font-medium text-white break-words">{project.year}</span>
              </div>
              <div className="flex items-start justify-between gap-6 border-b border-white/5 pb-3">
                <span className="shrink-0 text-[#666]">Role</span>
                <span className="text-right font-medium leading-relaxed text-white break-words">{project.role}</span>
              </div>
              <div className="flex items-start justify-between gap-6 border-b border-white/5 pb-3">
                <span className="shrink-0 text-[#666]">Duration</span>
                <span className="text-right font-medium text-white break-words">{project.duration}</span>
              </div>
              <div className="pt-2 flex flex-wrap gap-4">
                {project.liveLink && (
                  <a
                    href={project.liveLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#c0c0c0] transition-colors"
                  >
                    Live <ExternalLink size={12} />
                  </a>
                )}
                {project.github && (
                  <a
                    href={project.github}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#c0c0c0] transition-colors"
                  >
                    GitHub <Github size={12} />
                  </a>
                )}
                {project.prototype && (
                  <a
                    href={project.prototype}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#c0c0c0] transition-colors"
                  >
                    Prototype <Eye size={12} />
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
