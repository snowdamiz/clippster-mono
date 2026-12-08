export * from '@/services/campaignApi?real';
export async function listMyCampaigns() { return { success: true, campaigns: [] }; }
export async function listOrganizationCampaigns() { return { success: true, campaigns: [] }; }
