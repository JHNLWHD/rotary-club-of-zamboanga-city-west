import { defaultSocialImage } from "~/lib/social-image";
import {
  Box,
  Container,
  Stack,
  Heading,
  Text,
  SimpleGrid,
  Badge,
  Button,
  Flex,
  Icon,
} from "@chakra-ui/react";
import { ExternalLink, FileText, Calendar, Hash } from "lucide-react";
import { PageHero } from "~/components/ui/PageHero";
import { ComingSoon } from "~/components/ui/ComingSoon";
import { data, useLoaderData } from "react-router";
import { fetchBoardResolutions } from "~/lib/contentful-api";
import type { Route } from "./+types/about.board-resolutions";

export async function loader() {
  try {
    const boardResolutionsFromCms = await fetchBoardResolutions();
    return {
      boardResolutions: boardResolutionsFromCms || [],
      unavailable: false,
    };
  } catch (error) {
    if (globalThis.__STRICT_CONTENT__) throw error;
    console.error('Error loading board resolutions:', error);
    return data({
      boardResolutions: [],
      unavailable: true,
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export const headers: Route.HeadersFunction = ({ loaderHeaders, parentHeaders }) => {
  const responseHeaders = new Headers(parentHeaders);
  const cacheControl = loaderHeaders.get("Cache-Control");
  if (cacheControl) responseHeaders.set("Cache-Control", cacheControl);
  return responseHeaders;
};

export function meta({ data, matches }: Route.MetaArgs) {
  const hasResolutions = Boolean(data?.boardResolutions?.length);
  const unavailable = data?.unavailable;
  const description = unavailable
    ? "Board resolutions are temporarily unavailable. Please try again later."
    : hasResolutions
    ? "Read the published board resolutions and governance documents of Rotary Club of Zamboanga City West."
    : "No board resolutions are currently published. Contact the Rotary Club of Zamboanga City West secretary to request a governance record.";
  return [
    { title: "Board Resolutions | Rotary Club of Zamboanga City West" },
    { name: "description", content: description },
    { name: "robots", content: unavailable || hasResolutions ? "index, follow" : "noindex, follow" },
    { name: "keywords", content: "board resolutions, Rotary governance, club policies, official documents, Zamboanga City West" },
    
    // Open Graph tags
    { property: "og:title", content: "Board Resolutions | Rotary Club of Zamboanga City West" },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:url", content: "https://rotaryzcwest.org/about/board-resolutions" },
    { property: "og:image", content: defaultSocialImage(matches) },
    
    // Canonical URL
    { tagName: "link", rel: "canonical", href: "https://rotaryzcwest.org/about/board-resolutions" },
  ];
}

export default function BoardResolutions() {
  const { boardResolutions, unavailable } = useLoaderData<typeof loader>();
  
  const handleResolutionClick = (link: string) => {
    window.open(link, '_blank', 'noopener,noreferrer');
  };

  const formatDateForDisplay = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <>
      <PageHero
        title="Board Resolutions"
        description={unavailable
          ? "Board resolutions are temporarily unavailable. Please try again later."
          : boardResolutions.length
          ? "Read the club’s published board resolutions and governance documents."
          : "Contact the club secretary to request a governance record while the public archive is being prepared."}
      />

      <Container maxW="1200px" py={{ base: 12, md: 20 }}>
        <Stack gap={12}>
          {/* Introduction Section */}
          <Box textAlign="center" maxW="800px" mx="auto">
            <Heading as="h2" fontSize={{ base: "2xl", md: "3xl" }} mb={4} color="brand.600">
              Official Club Governance
            </Heading>
            <Text fontSize="lg" color="gray.600" lineHeight="relaxed">
              Our board resolutions represent the official decisions and policies of the Rotary Club of Zamboanga City West. 
              These documents ensure transparency and accountability in our governance while guiding our mission of Service Above Self.
            </Text>
          </Box>

          {/* Board Resolutions Grid or Coming Soon */}
          {unavailable ? (
            <Box role="status">
              <ComingSoon
                title="Board resolutions are temporarily unavailable"
                message="Please try again later or contact the club secretary to request a document."
                colorScheme="brand"
                size="lg"
                maxWidth="600px"
              />
            </Box>
          ) : boardResolutions.length > 0 ? (
            <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={6}>
              {boardResolutions.map((resolution, index) => (
                <Box 
                  key={index} 
                  bg="white"
                  border="1px solid"
                  borderColor="gray.200"
                  _hover={{ 
                    transform: "translateY(-4px)",
                    boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
                    borderColor: "brand.300"
                  }}
                  transition="all 0.3s ease-out"
                  borderRadius="xl"
                  overflow="hidden"
                >
                  <Box p={6} pb={3}>
                    <Flex align="center" gap={3} mb={3}>
                      <Icon as={Hash} color="brand.500" boxSize={5} />
                      <Badge 
                        colorScheme="brand" 
                        variant="solid" 
                        fontSize="sm"
                        px={3}
                        py={1}
                        borderRadius="full"
                      >
                        {resolution.resolutionNumber}
                      </Badge>
                    </Flex>
                    <Heading size="md" lineHeight="tight" color="gray.800">
                      {resolution.title}
                    </Heading>
                  </Box>
                  
                  <Box p={6} pt={0}>
                    <Stack gap={4}>
                      <Flex align="center" gap={2} color="gray.600">
                        <Icon as={Calendar} boxSize={4} />
                        <Text fontSize="sm" fontWeight="medium">
                          {formatDateForDisplay(resolution.dateSigned)}
                        </Text>
                      </Flex>
                      
                      <Button
                        colorScheme="brand"
                        variant="outline"
                        size="sm"
                        onClick={() => handleResolutionClick(resolution.googleDriveLink)}
                        _hover={{
                          bg: "brand.50",
                          borderColor: "brand.400"
                        }}
                        w="full"
                      >
                        <Flex align="center" gap={2}>
                          <ExternalLink size={16} />
                          Learn More
                          <FileText size={16} />
                        </Flex>
                      </Button>
                    </Stack>
                  </Box>
                </Box>
              ))}
            </SimpleGrid>
          ) : (
            <ComingSoon
              title="No resolutions are currently published"
              message="The site will show only governance records supplied through the club's content system. Contact the club secretary to request a document."
              colorScheme="brand"
              size="lg"
              maxWidth="600px"
            />
          )}

          {/* Additional Information */}
          <Box 
            bg="gray.50" 
            p={8} 
            borderRadius="xl" 
            textAlign="center"
            border="1px solid"
            borderColor="gray.200"
          >
            <Heading as="h3" fontSize="xl" mb={4} color="gray.700">
              Need More Information?
            </Heading>
            <Text color="gray.600" maxW="600px" mx="auto">
              For questions about specific board resolutions or to request additional governance documents, 
              please contact our club secretary or reach out through our contact page.
            </Text>
          </Box>
        </Stack>
      </Container>
    </>
  );
}
