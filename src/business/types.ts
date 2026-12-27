import type {BusinessFeatures} from "../templates/business-features";
import type { AvailableTemplateId } from "../templates/types";
import type { PosLayoutId } from "../layouts/types";
import type { AppearanceConfiguration } from "../theme/types";
import type { BusinessCurrency } from "../utils/currency";

export interface BusinessProfile {
  readonly id: string;
  name: string;
  logoUri: string | null;
  address: string | null;
  contact: string | null;
  readonly templateId: AvailableTemplateId;
  readonly currency: BusinessCurrency;
}
export interface BusinessConfiguration {
  templateVersion: number;
  features?: BusinessFeatures;
  layoutId: PosLayoutId;
  appearance: AppearanceConfiguration;
}
export interface BusinessDefinition {
  operationalEngine?: "legacy"|"universal";
  profile: BusinessProfile;
  configuration: BusinessConfiguration;
}
