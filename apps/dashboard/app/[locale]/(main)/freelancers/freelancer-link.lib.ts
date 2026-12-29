/**
 * The contact button on talent.tallaby.com (ROADMAP.md F-189b) opens a
 * freelancer's profile or service here, so sign-in and sign-up bring the seller
 * back to it. Pure, and free of the freelancers code: the proxy imports it.
 */
const FREELANCER_LINK = /^\/freelancers\/(?:services\/)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type FreelancerLinkPath = `/freelancers/${string}`;

/** The path itself when it is exactly one of those two pages, or null. The page checks that the id exists. */
export const freelancerLinkPath = (path: string): FreelancerLinkPath | null => (FREELANCER_LINK.test(path) ? (path as FreelancerLinkPath) : null);
