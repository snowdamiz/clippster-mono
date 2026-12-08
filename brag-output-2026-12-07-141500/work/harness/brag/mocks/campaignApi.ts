export type Campaign = any;
export const listOrganizationCampaigns = async () => ({ success: true, campaigns: [] });
export const listMyCampaigns = async () => ({ success: true, campaigns: [] });
export const filterCampaignsOpenForPosting = (c: any[]) => c;
