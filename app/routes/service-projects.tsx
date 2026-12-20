import { defaultSocialImage, SITE_ORIGIN } from "~/lib/social-image";
import {
  Box,
  Heading,
  Text,
  Container,
  Stack,
  SimpleGrid,
} from "@chakra-ui/react";
import { data, useLoaderData } from "react-router";
import { fetchAllProjects } from "../lib/contentful-api";
import { ProjectCard } from "../components/ui/ProjectCard";
import { PageHero } from "../components/ui/PageHero";
import type { Route } from "./+types/service-projects";
import type { Project } from "../lib/contentful-types";
import { Users, Target } from "lucide-react";

const draftPreview = import.meta.env.VITE_SERVICE_PROJECT_DRAFT_PREVIEW === 'true';

type LoaderData = {
  projects: Project[];
  unavailable?: boolean;
  socialImage?: string;
};

export async function loader() {
  try {
    const allProjects = await fetchAllProjects();
    return { 
      projects: allProjects,
      socialImage: new URL('/og/service-projects-redesign.jpg', SITE_ORIGIN).href,
    };
  } catch (error) {
    if (globalThis.__STRICT_CONTENT__) throw error;
    console.error('Error loading projects data on server:', error);
    return data({
      projects: [],
      unavailable: true,
    }, { status: 503 });
  }
}
export function meta({ data, matches }: Route.MetaArgs) {
  const socialImage = (data as LoaderData | undefined)?.socialImage || defaultSocialImage(matches);
  if ((data as LoaderData | undefined)?.unavailable) {
    return [
      { title: "Service Projects Temporarily Unavailable | Rotary Club of Zamboanga City West" },
      { name: "description", content: "Project records are temporarily unavailable. Please try again later." },
      { name: "robots", content: "noindex, nofollow" },
    ];
  }

  if (draftPreview) {
    return [
      { title: "Service Project Draft Preview | Rotary Club of Zamboanga City West" },
      { name: "description", content: "Review the latest project drafts and header images before publication." },
      { name: "robots", content: "noindex, nofollow" },
    ];
  }

  return [
    { title: "Service Projects | Rotary Club of Zamboanga City West" },
    { name: "description", content: "Review published Rotary Club of Zamboanga City West project records with dates, locations, partners, and project details." },
    { name: "keywords", content: "Rotary service projects, community service Zamboanga City, clean water initiatives Philippines, education programs Mindanao, healthcare projects Zamboanga, peace building initiatives, Rotary community impact, local service projects, humanitarian aid Philippines" },
    
    // Open Graph tags
    { property: "og:title", content: "Service Projects | Rotary Club of Zamboanga City West" },
    { property: "og:description", content: "Review the club’s published project records with dates, locations, partners, and details." },
    { property: "og:type", content: "website" },
    { property: "og:url", content: "https://rotaryzcwest.org/service-projects" },
    { property: "og:image", content: socialImage },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: "Rotary Club of Zamboanga City West service projects and community initiatives" },
    { property: "og:site_name", content: "Rotary Club of Zamboanga City West" },
    
    // Twitter Card tags
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: "Service Projects | Rotary Club of Zamboanga City West" },
    { name: "twitter:description", content: "Published project records from Rotary Club of Zamboanga City West." },
    { name: "twitter:image", content: socialImage },
    { name: "twitter:image:alt", content: "Rotary Club of Zamboanga City West — Service projects. Local work. Published records." },
    
    // Additional SEO tags
    { name: "robots", content: "index, follow" },
    { name: "author", content: "Rotary Club of Zamboanga City West" },
    { name: "geo.region", content: "PH-ZAM" },
    { name: "geo.placename", content: "Zamboanga City, Philippines" },
    { name: "geo.position", content: "6.9214;122.0790" },
    { name: "ICBM", content: "6.9214, 122.0790" },
    
    // Canonical URL
    { tagName: "link", rel: "canonical", href: "https://rotaryzcwest.org/service-projects" },
    
    // Structured data for better search results
    { name: "application-name", content: "Rotary Club of Zamboanga City West" },
    { name: "theme-color", content: "#17458f" },
  ];
}

export default function ServiceProjects() {
  const { projects, unavailable } = useLoaderData() as LoaderData;
  const locationCount = new Set(projects.map((project) => project.location?.trim()).filter(Boolean)).size;

  return (
    <Box>
      <PageHero
        title={draftPreview ? "Service Project Draft Preview" : "Our Service Projects"}
        description={draftPreview
          ? "Review the latest project drafts and header images. Changes shown in this preview have not been published to the public site."
          : "Review the project records currently published by the club, including dates, locations, partners, and the details behind each handover."}
        stats={unavailable ? [] : [
          {
            icon: <Target size={24} color="white" />,
            value: projects.length.toString(),
            label: draftPreview ? "Projects in preview" : "Published projects"
          },
          {
            icon: <Users size={24} color="white" />,
            value: locationCount.toString(),
            label: "Locations represented"
          }
        ]}
      />

      {/* Projects Grid Section */}
      <Container maxW="1400px" py={{ base: 8, md: 14 }} px={{ base: 4, md: 8 }}>
        <Stack gap={12} align="center">

          {projects.length > 0 ? (
            <SimpleGrid 
              columns={{ base: 1, md: 2, lg: 3 }} 
              gap={{ base: 10, md: 8 }}
              w="full"
            >
              {projects.map((project) => (
                <ProjectCard key={project.title} project={project} />
              ))}
            </SimpleGrid>
          ) : (
            <Box 
              bg="white" 
              p={12} 
              borderRadius="2xl" 
              border="1px solid" 
              borderColor="gray.200"
              w="full" 
              maxW="600px"
              boxShadow="lg"
              textAlign="center"
              role={unavailable ? "status" : undefined}
            >
              <Box
                p={4}
                borderRadius="full"
                bg="brand.50"
                display="inline-flex"
                alignItems="center"
                justifyContent="center"
                mb={6}
              >
                <Target size={32} color="#17458f" />
              </Box>
              <Heading as="h2" fontSize="2xl" color="gray.900" mb={4}>
                {unavailable ? "Service Projects Temporarily Unavailable" : "Service Above Self"}
              </Heading>
              <Text color="gray.700" mb={4} lineHeight="relaxed">
                {unavailable
                  ? "Project records are temporarily unavailable. Please try again later."
                  : "From clean water initiatives to education programs, healthcare outreach to peacebuilding efforts - our projects address the most pressing needs in our community."}
              </Text>
              {!unavailable && (
                <Text color="gray.600" fontSize="sm">
                  {draftPreview ? "No project records are available in this preview yet." : "No project records are published on this page yet."}
                </Text>
              )}
            </Box>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
