import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { DatesClientComponent } from './dates-client';
import { DepartmentService } from './services/department.service';
import { DateService } from '../date/services/date.service';

describe('Teléfono obligatorio en la tablet', () => {
  let booking: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    booking = vi.fn().mockReturnValue(of({ id: 99, dateCode: 'T-0099' }));
    TestBed.configureTestingModule({
      imports: [DatesClientComponent],
      providers: [
        { provide: DepartmentService, useValue: { getDepartments: () => of([]) } },
        { provide: DateService, useValue: {
          setClientToDate: booking,
          getDatesDepartment: () => of([]),
          getDatesDepartmentsDate: () => of([])
        } }
      ]
    });
  });

  function setup() {
    const fixture = TestBed.createComponent(DatesClientComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.departmentSelected = { id: 2, code: 'administrator' };
    component.serviceTypeSelected = 'EMPRESAS';
    component.selectedDayISO = '2030-01-15';
    component.hour = '10:00';
    component.nameClient = 'Cliente';
    component.step = 4;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    return { fixture, component };
  }

  it.each(['', ' ', '123456', '600ABC123', '34+600123456', '++34600123456',
    '+1234567890123456', '600/123/456', '0'.repeat(41)])(
    'rechaza %j sin enviar la reserva', phone => {
      const { component } = setup();
      component.phoneClient = phone;
      expect(component.isPhoneValid).toBe(false);
      component.createDate();
      expect(booking).not.toHaveBeenCalled();
      expect(component.errorMessage).toContain('teléfono');
    }
  );

  it.each([
    ['600123456', '600123456'],
    ['+34 (600) 123-456', '+34600123456'],
    ['600.123.456', '600123456'],
    ['١٢٣٤٥٦٧٨٩', '123456789'],
    ['۰۱۲۳۴۵۶۷۸', '012345678'],
    ['0123456', '0123456'],
    ['+123456789012345', '+123456789012345'],
    ['+34\u00a0600\u202f123 456', '+34600123456']
  ])('envía %s normalizado como %s', (phone, normalized) => {
    const { component } = setup();
    component.phoneClient = phone;
    component.createDate();
    expect(booking).toHaveBeenCalledWith(expect.objectContaining({
      phoneClient: normalized, serviceType: 'EMPRESAS', nameClient: 'Cliente'
    }));
    expect(component.step).toBe(5);
  });

  it('muestra teléfono debajo del nombre y desactiva confirmar si falta', async () => {
    const { fixture, component } = setup();
    await fixture.whenStable();
    const inputs = fixture.nativeElement.querySelectorAll('input');
    expect(inputs[0].id).toBe('fullName');
    expect(inputs[1].id).toBe('phoneClient');
    expect(inputs[1].type).toBe('tel');
    expect(inputs[1].required).toBe(true);
    expect(fixture.nativeElement.querySelector('#create-date').disabled).toBe(true);
    component.phoneClient = '+34 600 123 456';
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#create-date').disabled).toBe(false);
  });

  it('conserva el teléfono al cambiar de idioma y mantiene el número de izquierda a derecha', () => {
    const { fixture, component } = setup();
    component.phoneClient = '+34 600 123 456';
    for (const language of component.languages) {
      component.setLanguage(language.code);
      expect(component.phoneClient).toBe('+34 600 123 456');
      expect(fixture.nativeElement.querySelector('label[for="phoneClient"]').textContent)
        .toContain(component.t('phoneNumber'));
      expect(fixture.nativeElement.querySelector('#phoneClient').dir).toBe('ltr');
    }
  });

  it('borra los datos al finalizar para el siguiente cliente', () => {
    const { component } = setup();
    component.phoneClient = '600123456';
    component.createDate();
    component.goToStart();
    expect(component.phoneClient).toBe('');
    expect(component.nameClient).toBe('');
    expect(component.step).toBe(1);
  });

  it('evita una segunda reserva mientras se está confirmando', () => {
    const pending = new Subject();
    booking.mockReturnValue(pending);
    const { component } = setup();
    component.phoneClient = '600123456';
    component.createDate();
    component.createDate();
    expect(booking).toHaveBeenCalledTimes(1);
  });

  it('mantiene el teléfono si otra persona ocupa el horario antes de confirmar', () => {
    booking.mockReturnValue(throwError(() => ({ status: 409 })));
    const { component } = setup();
    component.phoneClient = '600123456';
    component.createDate();
    expect(component.step).toBe(2);
    expect(component.phoneClient).toBe('600123456');
    expect(component.errorMessage).toContain('ocuparse');
  });
});
