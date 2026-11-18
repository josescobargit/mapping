export type PilotAccount={id:string;username:string;full_name:string;role:'admin'|'supervisor'|'field';active:boolean;state:'pending'|'ready'}
export const catalogueKinds={products:'Productos',flavors:'Sabores',presentations:'Presentaciones',chains:'Cadenas farmacéuticas',activities:'Actividades',categories:'Categorías de observación'} as const
export type CatalogueKind=keyof typeof catalogueKinds
export type CatalogueItem={id:string;name:string;active:boolean;flavor_id?:string|null;presentation_id?:string|null;variant?:string;presentation?:string}
export interface PilotRepository {
 accounts(search:string,after?:string):Promise<PilotAccount[]>
 create(input:{operation_id:string;username:string;full_name:string;role:string;password:string}):Promise<void>
 reset(target:string,password:string):Promise<void>
 active(target:string,enabled:boolean):Promise<void>
 password(current_password:string,password:string):Promise<void>
 catalogue(kind:CatalogueKind,search:string,after?:CatalogueItem):Promise<CatalogueItem[]>
 save(kind:CatalogueKind,item:CatalogueItem):Promise<void>
 check(kind:CatalogueKind,items:unknown[]):Promise<number>
 import(kind:CatalogueKind,items:unknown[],operation_id:string,source:string):Promise<{rows:number;replayed:boolean}>
}
