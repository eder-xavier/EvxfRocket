import { ESTES_MOTORS } from './motorsEstes.js';

/** Registro de motores comerciais: Estes embutidos + motores .eng importados pelo usuário. */
let custom = [];
export const setCustomMotors = (list) => { custom = Array.isArray(list) ? list : []; };
export const getCustomMotors = () => custom;
export const allMotors = () => [...ESTES_MOTORS, ...custom];
export const getMotor = (id) => allMotors().find((m) => m.id === id) ?? ESTES_MOTORS.find((m) => m.id === 'estes-c6-5');
