export type PolicyType = 'terms' | 'returns' | 'shipping' | 'privacy';

export interface IPolicy {
  type: PolicyType; // kon policy
  title: string; // "Return Policy"
  content: string; // policy er full text
}
