"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Users,
  Wallet,
  MapPin,
  Clock,
  ImageIcon,
  BarChart3,
  HandCoins,
  GraduationCap,
  BookOpenText,
  Library,
  Droplet,
  Sprout,
  HeartPulse,
  Landmark,
  Home,
  Flag,
  CalendarDays,
  UsersRound,
  MicVocal,
  Youtube,
  Facebook,
  ScrollText,
  Newspaper,
  ExternalLink,
  School,
  BookOpenCheck,
  Gift,
  BookOpen,
  Hourglass,
  Scale,
  SearchCheck,
  BadgeCheck,
  ShieldCheck,
  HeartHandshake,
  Siren,
  Infinity as InfinityIcon,
  Droplets,
  Wrench,
  Handshake,
  HandHeart,
  TreePine,
  Leaf,
  Megaphone,
  Stethoscope,
  Pill,
  Tent,
  Package,
  Building2,
  Hammer,
  HousePlus,
  PawPrint,
  Briefcase,
  Snowflake,
  Moon,
  Heart,
  Activity,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { getDictionary, type ProjectImpactIcon } from "@/lib/i18n/dictionaries";
import { projectMedia, projectBanners, PROJECT_CATEGORY_SLUGS, siteConfig } from "@/lib/siteConfig";
import type { GalleryItem } from "@/types";
import { SectionDivider } from "../../../components/SectionDivider";
import { FadeIn } from "../../../components/FadeIn";
import { UploadedMediaTab } from "../../components/UploadedMediaTab";

// Same order as dictionaries.ts's `projects.categories` / siteConfig's `projectMedia`.
const CATEGORY_ICONS = [
  GraduationCap,
  BookOpenText,
  Library,
  HandCoins,
  Users,
  Droplet,
  Sprout,
  HeartPulse,
  Landmark,
  Home,
];

const IMPACT_ICONS: Record<ProjectImpactIcon, LucideIcon> = {
  milestone: Flag,
  monthly: CalendarDays,
  gathering: UsersRound,
  conference: MicVocal,
  youtube: Youtube,
  facebook: Facebook,
  books: BookOpenText,
  dua: ScrollText,
  publication: Newspaper,
  maktab: School,
  classroom: BookOpenCheck,
  students: Users,
  free: Gift,
  quran: BookOpen,
  teacher: GraduationCap,
  library: Library,
  readers: UsersRound,
  ongoing: Hourglass,
  scale: Scale,
  verify: SearchCheck,
  priority: BadgeCheck,
  transparency: ShieldCheck,
  giving: HandCoins,
  orphan: HeartHandshake,
  scholar: GraduationCap,
  family: Users,
  emergency: Siren,
  longTerm: InfinityIcon,
  winter: Snowflake,
  eid: Moon,
  water: Droplets,
  maintenance: Wrench,
  welfare: Handshake,
  community: UsersRound,
  sadaqahJariyah: HandHeart,
  tree: TreePine,
  greening: Leaf,
  awareness: Megaphone,
  care: Sprout,
  sustainable: InfinityIcon,
  medical: Stethoscope,
  medicine: Pill,
  camp: Tent,
  relief: Package,
  mosque: Landmark,
  madrasa: Building2,
  renovation: Hammer,
  oversight: SearchCheck,
  committee: Users,
  house: HousePlus,
  livestock: PawPrint,
  employment: Briefcase,
  training: GraduationCap,
  selfReliance: BadgeCheck,
  marriage: Heart,
  checkup: Activity,
};

// Social cards link out to siteConfig's URLs (skipped if an href is ever blanked).
const IMPACT_LINKS: Partial<Record<ProjectImpactIcon, string>> = {
  youtube: siteConfig.youtube.href || undefined,
  facebook: siteConfig.facebook.href || undefined,
};

interface ProjectDetailContentProps {
  slug: string;
  galleryItems: GalleryItem[];
}

// Lightweight **bold** support for description copy — splits on the markers and wraps the
// matched spans in <strong>, leaving plain text (no markers) untouched.
const renderWithBold = (text: string) =>
  text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-emerald-950">
        {part}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  );

export const ProjectDetailContent = ({
  slug,
  galleryItems,
}: ProjectDetailContentProps) => {
  const { language } = useLanguage();
  const { projects, projectDetail } = getDictionary(language);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const index = PROJECT_CATEGORY_SLUGS.findIndex((s) => s === slug);
  const category = projects.categories.find((c) => c.slug === slug);

  if (!category) {
    return (
      <div className="w-full max-w-none xs:max-w-sm sm:max-w-2xl mx-auto px-3 xs:px-4 py-16 xs:py-24 text-center">
        <h1 className="text-xl xs:text-2xl font-bold text-emerald-950">{projectDetail.notFoundTitle}</h1>
        <p className="mt-3 text-sm xs:text-base text-gray-600">{projectDetail.notFoundBody}</p>
        <Link
          href="/projects"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
        >
          <ArrowLeft size={16} />
          {projectDetail.backToProjects}
        </Link>
      </div>
    );
  }

  const Icon = CATEGORY_ICONS[index] ?? HandCoins;
  const media = projectMedia[index] ?? { image: null, video: null };
  const bannerEntry = projectBanners[index] ?? null;
  const banner = typeof bannerEntry === "string" ? { src: bannerEntry, position: "center" } : bannerEntry;

  return (
    <div>
      <div className="relative bg-emerald-950 overflow-hidden h-[280px] xs:h-[300px] sm:h-[360px] md:h-[420px] lg:h-[500px]">
        {banner ? (
          <>
            <Image
              src={banner.src}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
              style={{ objectPosition: banner.position }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-emerald-950/75 to-emerald-950/45" />
          </>
        ) : (
          <div className="absolute inset-0 pattern-lattice-light" />
        )}
        <div className="relative h-full flex items-end lg:items-center">
          <div className="w-full max-w-none xs:max-w-sm sm:max-w-3xl md:max-w-5xl lg:max-w-7xl xl:max-w-8xl 2xl:max-w-9xl mx-auto px-3 xs:px-4 sm:px-6 lg:px-8 pb-5 xs:pb-6 sm:pb-7 md:pb-8 lg:pb-0">
            <FadeIn>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1.5 text-sm text-emerald-200 hover:text-white transition-colors"
              >
                <ArrowLeft size={15} />
                {projectDetail.backToProjects}
              </Link>
              <div className="mt-5 flex items-center gap-3">
                <span className="flex items-center justify-center w-12 h-12 xs:w-14 xs:h-14 rounded-full bg-white/10 text-amber-400 flex-shrink-0">
                  <Icon size={26} />
                </span>
                <h1 className="text-xl xs:text-2xl sm:text-3xl font-bold text-white">{category.title}</h1>
              </div>
              <p className="mt-5 text-sm xs:text-base text-emerald-100 leading-relaxed max-w-3xl">{category.blurb}</p>
              <SectionDivider className="mt-5" align="start" />
            </FadeIn>
          </div>
        </div>
      </div>

      <div className="w-full max-w-none xs:max-w-sm sm:max-w-3xl md:max-w-5xl lg:max-w-7xl xl:max-w-8xl 2xl:max-w-9xl mx-auto px-3 xs:px-4 sm:px-6 lg:px-8 py-10 xs:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 xs:gap-8">
          <FadeIn className="lg:col-span-3">
            <h2 className="text-lg xs:text-xl font-bold text-emerald-950 mb-4">{projectDetail.descriptionTitle}</h2>
            <div className="space-y-4">
              {category.description.split("\n\n").map((paragraph) => (
                <p key={paragraph} className="text-sm xs:text-base text-gray-700 leading-relaxed">
                  {renderWithBold(paragraph)}
                </p>
              ))}
            </div>

            {category.highlights && (
              <div className="mt-8 bg-emerald-50 border border-emerald-100 rounded-2xl p-5 xs:p-6">
                <h3 className="text-base xs:text-lg font-bold text-emerald-950 mb-4">{category.highlights.title}</h3>
                <ul className="space-y-2.5">
                  {category.highlights.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm xs:text-base text-gray-700 leading-relaxed">
                      <Check size={16} className="mt-1 flex-shrink-0 text-amber-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </FadeIn>

          <FadeIn delayMs={100} className="lg:col-span-2">
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-amber-400">
                <h3 className="text-sm font-semibold text-emerald-950 mb-3">{projectDetail.objectivesTitle}</h3>
                <ul className="space-y-2">
                  {category.objectives.map((objective) => (
                    <li key={objective} className="flex items-start gap-2 text-sm text-gray-600 leading-relaxed">
                      <Check size={14} className="mt-1 flex-shrink-0 text-amber-500" />
                      <span>{objective}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-amber-400">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50 text-emerald-700">
                    <Users size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-950">{projectDetail.audienceTitle}</h3>
                    <p className="text-sm text-gray-600 mt-1">{category.targetAudience}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-amber-400">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50 text-emerald-700">
                    <Wallet size={18} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold text-emerald-950 mb-2">{projectDetail.budgetTitle}</h3>
                    <ul className="space-y-1.5">
                      {category.budgetItems.map((budgetItem) => (
                        <li key={budgetItem} className="text-sm text-gray-600">
                          {budgetItem}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xs:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-amber-400">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50 text-emerald-700">
                      <MapPin size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-emerald-950">{projectDetail.areaTitle}</h3>
                      <p className="text-sm text-gray-600 mt-1">{category.area}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-amber-400">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50 text-emerald-700">
                      <Clock size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-emerald-950">{projectDetail.durationTitle}</h3>
                      <p className="text-sm text-gray-600 mt-1">{category.duration}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>

        {category.programs && (
          <FadeIn delayMs={100}>
            <div className="mt-10 xs:mt-12 text-center">
              <h2 className="text-xl xs:text-2xl font-bold text-emerald-950">{category.programs.title}</h2>
              <SectionDivider className="mt-4 mb-6" />
            </div>
            <div
              className={`grid grid-cols-1 gap-4 xs:gap-6 ${
                // Four cards would leave one orphan on a 3-column row, so lay them out 2×2, then 4 across.
                category.programs.items.length === 4 ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3"
              }`}
            >
              {category.programs.items.map((program, programIndex) => {
                const ProgramIcon = IMPACT_ICONS[program.icon];
                return (
                  <div
                    key={program.title}
                    className="relative overflow-hidden rounded-2xl bg-white border border-emerald-100 shadow-sm px-5 xs:px-6 pt-6 pb-7 border-t-4 border-t-amber-400"
                  >
                    <span
                      className="absolute top-3 right-4 text-4xl font-bold text-emerald-900/10 select-none"
                      aria-hidden="true"
                    >
                      {(programIndex + 1).toLocaleString(language === "bn" ? "bn-BD" : "en-US", { minimumIntegerDigits: 2 })}
                    </span>
                    <span className="flex items-center justify-center w-14 h-14 rounded-full bg-emerald-900 text-amber-400 ring-4 ring-amber-400/15">
                      <ProgramIcon size={26} />
                    </span>
                    <h3 className="mt-4 text-base xs:text-lg font-bold text-emerald-950">{program.title}</h3>
                    <p className="mt-2 text-sm xs:text-base text-gray-600 leading-relaxed">{program.body}</p>
                  </div>
                );
              })}
            </div>
          </FadeIn>
        )}

        <FadeIn delayMs={100}>
          <div className="mt-10 xs:mt-12 rounded-2xl bg-emerald-950 pattern-lattice-light text-center px-5 xs:px-8 py-8 xs:py-10">
            <h2 className="text-lg xs:text-xl font-bold text-white">{category.support?.title ?? projects.ctaTitle}</h2>
            {category.support ? (
              <div className="mt-3 max-w-3xl mx-auto space-y-3">
                {category.support.body.split("\n\n").map((paragraph) => (
                  <p key={paragraph} className="text-sm xs:text-base text-emerald-100 leading-relaxed [&_strong]:text-amber-300">
                    {renderWithBold(paragraph)}
                  </p>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm xs:text-base text-emerald-100 max-w-2xl mx-auto leading-relaxed">
                {projects.ctaBody}
              </p>
            )}
            <Link
              href="/contact"
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-amber-500 text-emerald-950 text-sm xs:text-base font-bold hover:bg-amber-400 transition-colors"
            >
              {projects.ctaButton}
              <HandCoins size={18} />
            </Link>
          </div>
        </FadeIn>

        <FadeIn delayMs={150}>
          <div className="mt-10 xs:mt-12 text-center">
            <h2 className="text-xl xs:text-2xl font-bold text-emerald-950">{projectDetail.galleryTitle}</h2>
            <SectionDivider className="mt-4 mb-6" />
          </div>
          {galleryItems.length > 0 ? (
            // All of the project's media is passed up front, so there's no cursor to load more from.
            <UploadedMediaTab initialItems={galleryItems} initialCursor={null} />
          ) : (
            <div className="rounded-2xl overflow-hidden bg-emerald-50 border border-emerald-100 aspect-[16/9] xs:aspect-[21/9] flex flex-col items-center justify-center gap-2 pattern-lattice-light">
              <ImageIcon size={40} className="text-emerald-300" />
              <p className="text-sm text-emerald-800/70">{projectDetail.galleryComingSoon}</p>
            </div>
          )}
        </FadeIn>

        <FadeIn delayMs={150}>
          <div className="mt-10 xs:mt-12 text-center">
            <h2 className="text-xl xs:text-2xl font-bold text-emerald-950">{projectDetail.impactTitle}</h2>
            <SectionDivider className="mt-4 mb-6" />
          </div>
          {category.impactIntro && (
            <div className="relative overflow-hidden mb-8 rounded-2xl bg-white border border-emerald-100 shadow-sm">
              <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-amber-400 to-emerald-600" aria-hidden="true" />
              <div className="px-5 xs:px-8 py-6 xs:py-8">
                <h3 className="text-lg xs:text-xl font-bold text-emerald-950">{category.impactIntro.title}</h3>
                <SectionDivider className="mt-3 mb-5" align="start" />
                <div className="space-y-4">
                  {category.impactIntro.body.split("\n\n").map((paragraph) => (
                    <p key={paragraph} className="text-sm xs:text-base text-gray-700 leading-relaxed">
                      {renderWithBold(paragraph)}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )}
          {category.impactStats && category.impactStats.length > 0 ? (
            <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-4">
              {category.impactStats.map((stat) => {
                const StatIcon = stat.icon ? IMPACT_ICONS[stat.icon] : null;
                const href = stat.icon ? IMPACT_LINKS[stat.icon] : undefined;
                const card = (
                  <>
                    {StatIcon && (
                      <span className="mx-auto mb-3 flex items-center justify-center w-12 h-12 rounded-full bg-emerald-900 text-amber-400 ring-4 ring-amber-400/15 transition-transform group-hover:scale-105">
                        <StatIcon size={22} />
                      </span>
                    )}
                    <p className="text-2xl xs:text-3xl font-bold text-emerald-800">{stat.value}</p>
                    <p className="mt-1.5 text-sm xs:text-base font-semibold text-emerald-950">{stat.label}</p>
                    {stat.description && (
                      <p className="mt-1 text-xs xs:text-sm text-gray-600 leading-relaxed">{stat.description}</p>
                    )}
                    {href && (
                      <ExternalLink size={14} className="absolute top-4 right-4 text-emerald-400 group-hover:text-amber-500 transition-colors" />
                    )}
                  </>
                );
                // A lone last card in the 2-column layout spans the full row instead of sitting half-empty.
                const cardClass =
                  "group relative block rounded-2xl bg-emerald-50 border border-emerald-100 border-b-4 border-b-amber-400/70 py-6 xs:py-7 px-5 text-center xs:last:odd:col-span-2 lg:last:odd:col-span-1";
                return href ? (
                  <a
                    key={stat.label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${cardClass} hover:bg-white hover:shadow-md transition-all`}
                  >
                    {card}
                  </a>
                ) : (
                  <div key={stat.label} className={cardClass}>
                    {card}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-gray-50 border border-gray-200 py-10 xs:py-14 flex flex-col items-center justify-center gap-2">
              <BarChart3 size={36} className="text-gray-300" />
              <p className="text-sm text-gray-500">{projectDetail.impactComingSoon}</p>
            </div>
          )}
        </FadeIn>

        <FadeIn delayMs={150}>
          <div className="mt-10 xs:mt-12">
            <h2 className="text-xl xs:text-2xl font-bold text-emerald-950 text-center">{projectDetail.faqTitle}</h2>
            <SectionDivider className="mt-4 mb-6" />
            <div className="max-w-2xl mx-auto space-y-3">
              {category.faq.map((item, i) => {
                const isOpen = openFaqIndex === i;
                return (
                  <div key={item.question} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : i)}
                      className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="text-sm xs:text-base font-semibold text-emerald-950">{item.question}</span>
                      <ChevronDown
                        size={18}
                        className={`flex-shrink-0 text-emerald-600 transition-transform ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    {isOpen && (
                      <p className="px-5 pb-4 text-sm text-gray-600 leading-relaxed">{item.answer}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </FadeIn>

        <FadeIn delayMs={150}>
          <div className="mt-10 xs:mt-12 text-center">
            <Link
              href="/projects"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-emerald-300 text-emerald-800 text-sm font-semibold hover:bg-emerald-50 transition-colors"
            >
              {projectDetail.backToProjects}
              <ArrowRight size={16} />
            </Link>
          </div>
        </FadeIn>
      </div>
    </div>
  );
};
