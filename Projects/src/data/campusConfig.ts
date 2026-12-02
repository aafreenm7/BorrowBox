import { CampusConfig } from "@/types/borrowbox";

/**
 * Configurable demonstration campus metadata.
 * Kept isolated from UI components for future multi-campus backend configuration.
 */
export const DEMO_COLLEGES: { id: string; name: string; shortName: string; emailDomain: string }[] = [
  {
    id: "demo-campus",
    name: "Summit State University (Demo)",
    shortName: "Summit State",
    emailDomain: "student.demo.edu",
  },
  {
    id: "northbridge-tech",
    name: "Northbridge Institute of Technology (Demo)",
    shortName: "Northbridge Tech",
    emailDomain: "nit.demo.edu",
  },
  {
    id: "westview-eng",
    name: "Westview College of Engineering (Demo)",
    shortName: "Westview College",
    emailDomain: "westview.demo.edu",
  },
];

export const DEMO_CAMPUS: CampusConfig = {
  id: DEMO_COLLEGES[0].id,
  name: DEMO_COLLEGES[0].name,
  shortName: DEMO_COLLEGES[0].shortName,
  emailDomain: DEMO_COLLEGES[0].emailDomain,
  isDemoCampus: true,
  zones: [
    {
      id: "north-quad",
      label: "North Quad",
      shortLabel: "North Quad",
      hubs: ["Science Hall Lobby", "Maker Lab Atrium", "Engineering Commons"],
    },
    {
      id: "central-library",
      label: "Central Library",
      shortLabel: "Central Library",
      hubs: ["Main Library 3rd Fl Desk", "Study Commons North"],
    },
    {
      id: "south-dorms",
      label: "South Halls",
      shortLabel: "South Halls",
      hubs: ["Residence Hub Lobby", "Student Union Info Desk"],
    },
    {
      id: "west-labs",
      label: "West Labs",
      shortLabel: "West Labs",
      hubs: ["Precision Workshop", "Chemistry Patio Tables"],
    },
  ],
};
