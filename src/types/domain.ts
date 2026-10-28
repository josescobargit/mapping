export type Role = 'field' | 'supervisor' | 'admin'
export type VisitStatus = 'planned' | 'checked_in' | 'checkout_pending' | 'finished' | 'exception_pending' | 'cancelled'
export type ActivityStatus = 'draft' | 'submitted' | 'observed' | 'approved'
export type ImplementationStatus = 'pending' | 'in_progress' | 'partial' | 'installed' | 'maintenance' | 'removed'
export type ActivityType = 'implementation' | 'restocking' | 'audit' | 'promotion' | 'supervision'
export interface Store { id: string; name: string; city: 'Quito' | 'Guayaquil'; zone: string; address: string }
export interface Visit { id: string; storeId: string; fieldUserId: string; windowStart: string; windowEnd: string; status: VisitStatus }
export interface Activity { id: string; visitId: string; implementationId?: string; type: ActivityType; status: ActivityStatus; plannedQuantity: number; actualQuantity: number; notes: string }
export interface Implementation { id: string; storeId: string; status: ImplementationStatus; name: string }
