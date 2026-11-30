export const loginMessages={
 credentials:'Cuenta o clave incorrecta',
 origin:'Origen no permitido. Abre el enlace oficial de Servicio Express.',
 limited:'Demasiados intentos incorrectos. Espera 15 minutos.',
 configuration:'Acceso pendiente de configuración',
 unavailable:'Servicio temporalmente no disponible',
 session:'La clave fue aceptada, pero no se pudo conservar la sesión. Permite las cookies de este sitio y vuelve a intentarlo.',
} as const;
export function loginFeedback(query:Record<string,string|string[]|undefined>){
 const code=typeof query.access_error==='string'?query.access_error:'';
 const error=Object.hasOwn(loginMessages,code)?loginMessages[code as keyof typeof loginMessages]:query.access_check?loginMessages.session:'';
 const ref=typeof query.access_ref==='string'?query.access_ref:'';
 return {error,reference:/^[a-f0-9-]{36}$/i.test(ref)?ref:''};
}
