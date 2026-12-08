import { DEMO_ORG_ID } from './fixtures';
const store = { user: { id: 3, email: 'editor@demo.invalid', name: 'Demo Editor', owned_organization_id: DEMO_ORG_ID, account_type: 'organization', is_admin: false } };
export const useAuthStore = () => store;
