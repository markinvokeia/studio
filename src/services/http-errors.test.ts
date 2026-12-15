import { describe, expect, it } from 'vitest';

import { asProblem, createApiRequestError, errorMessageFrom } from '@/services/http-errors';

describe('errores del backend', () => {
    it('lee RFC 9457 del backend nuevo', () => {
        const problem = {
            type: 'about:blank',
            title: 'Conflicto',
            status: 409,
            detail: 'El horario se superpone con otra cita',
            code: 'appointment.overlap',
            request_id: 'req-1',
        };
        expect(errorMessageFrom(problem, 'x')).toBe('El horario se superpone con otra cita');
        const error = createApiRequestError(errorMessageFrom(problem, 'x'), 409, problem);
        expect(error.status).toBe(409);
        expect(error.isHttpError).toBe(true);
        expect(error.code).toBe('appointment.overlap');
        expect(error.requestId).toBe('req-1');
        expect(error.problem?.detail).toBe(problem.detail);
    });

    it('sigue leyendo las formas de n8n', () => {
        expect(errorMessageFrom({ message: 'Sin permiso' }, 'x')).toBe('Sin permiso');
        expect(errorMessageFrom({ error: 'Falló' }, 'x')).toBe('Falló');
        expect(errorMessageFrom([{ message: 'Primero' }], 'x')).toBe('Primero');
        expect(errorMessageFrom({}, 'HTTP error! status: 500')).toBe('HTTP error! status: 500');
        expect(asProblem({ message: 'Sin permiso' })).toBeUndefined();
        expect(createApiRequestError('m', 400, { message: 'm' }).problem).toBeUndefined();
    });

    it('message manda sobre detail (el backend nuevo manda los dos iguales)', () => {
        expect(errorMessageFrom({ message: 'a', detail: 'b', status: 422, title: 't' }, 'x')).toBe('a');
        expect(errorMessageFrom({ detail: 'b', status: 422, title: 't' }, 'x')).toBe('b');
        expect(errorMessageFrom({ status: 422, title: 't' }, 'x')).toBe('t');
    });
});
