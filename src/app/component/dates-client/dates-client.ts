import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DepartmentService } from './services/department.service';
import { DateService } from '../date/services/date.service';
import type { ServiceType } from '../date/services/date.service';

@Component({
  selector: 'app-dates-client',
  imports: [FormsModule],
  templateUrl: './dates-client.html',
  styleUrl: './dates-client.scss',
})
export class DatesClientComponent implements OnInit {
  public departments: any[] = [];
  public step = 1;
  public departmentSelected: any = null;
  public daySelected: any = null;

  public dates: any[] = [];
  public days: any[] = [];
  public hoursList: string[] = [];
  public hour = '';
  public nameClient = '';
  public dateCreated: any = null;

  public serviceTypeSelected: ServiceType | null = null;
  public showServiceTypeSelection = false;
  public isLoadingDates = false;
  public isSubmitting = false;
  public errorMessage = '';

  public weekDaysStr = [
    'Domingo', 'Lunes', 'Martes', 'Miércoles',
    'Jueves', 'Viernes', 'Sábado'
  ];

  public monthList = [
    'Enero', 'Febrero', 'Marzo', 'Abril',
    'Mayo', 'Junio', 'Julio', 'Agosto',
    'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  constructor(
    private readonly departmentService: DepartmentService,
    private readonly cdr: ChangeDetectorRef,
    private readonly dateService: DateService
  ) {}

  ngOnInit(): void {
    this.departmentService.getDepartments().subscribe({
      next: (response: any) => {
        this.departments = response;
        this.cdr.detectChanges();
      },
      error: () => {
        this.errorMessage =
          'No se han podido cargar los departamentos. Recargue la página.';
        this.cdr.detectChanges();
      }
    });
  }

  selectDepartment(department: any): void {
    if (this.isLoadingDates || this.isSubmitting) return;

    this.goToStart();
    this.departmentSelected = department;

    // Código de Gestoría en el catálogo actual.
    this.showServiceTypeSelection =
      department.code === 'administrator';

    if (this.showServiceTypeSelection) {
      this.cdr.detectChanges();
      return;
    }

    this.loadAvailableDays();
  }

  selectServiceType(serviceType: ServiceType): void {
    if (
      !this.showServiceTypeSelection ||
      this.isLoadingDates ||
      this.isSubmitting
    ) {
      return;
    }

    this.serviceTypeSelected = serviceType;
    this.loadAvailableDays();
  }

  private loadAvailableDays(): void {
    this.isLoadingDates = true;
    this.errorMessage = '';
    this.dates = [];
    this.days = [];
    this.daySelected = null;
    this.hoursList = [];
    this.hour = '';
    this.dateCreated = null;

    this.dateService.getDatesDepartment(
      this.departmentSelected.id,
      this.serviceTypeSelected
    ).subscribe({
      next: (response: any[]) => {
        this.dates = response;

        // Conservamos la fecha local recibida, sin convertirla a UTC.
        const uniqueDays = [
          ...new Set(
            response.map(date => String(date.dateTime).slice(0, 10))
          )
        ].sort();

        this.days = uniqueDays.map(date => {
          const localDate = new Date(`${date}T00:00:00`);

          return {
            date,
            weekDay: localDate.getDay(),
            day: localDate.getDate(),
            month: localDate.getMonth()
          };
        });

        this.step = 2;
        this.isLoadingDates = false;

        if (this.days.length === 0) {
          this.errorMessage =
            'No hay citas disponibles para esta selección.';
        }

        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingDates = false;
        this.errorMessage =
          'No se han podido cargar las fechas. Inténtelo de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }

  selectDay(date: string): void {
    if (this.isLoadingDates || this.isSubmitting) return;

    this.isLoadingDates = true;
    this.errorMessage = '';

    this.dateService.getDatesDepartmentsDate(
      this.departmentSelected.id,
      `${date}T00:00:00`,
      this.serviceTypeSelected
    ).subscribe({
      next: (response: any[]) => {
        this.hoursList = [
          ...new Set(
            response.map(item => String(item.dateTime).slice(11, 16))
          )
        ].sort();

        const localDate = new Date(`${date}T00:00:00`);

        this.daySelected = {
          day: localDate.getDate(),
          weekDay: localDate.getDay(),
          year: localDate.getFullYear(),
          month: localDate.getMonth()
        };

        this.hour = '';
        this.step = 3;
        this.isLoadingDates = false;

        if (this.hoursList.length === 0) {
          this.errorMessage =
            'Ya no quedan horas disponibles para este día.';
        }

        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingDates = false;
        this.errorMessage =
          'No se han podido cargar las horas. Inténtelo de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }

  selectTime(hour: string): void {
    if (this.isLoadingDates || this.isSubmitting) return;

    this.hour = hour;
    this.errorMessage = '';
    this.step = 4;
  }

  createDate(): void {
    if (this.isSubmitting || this.isLoadingDates) return;

    const name = this.nameClient.trim();

    if (name.length === 0 || name.length > 50) {
      this.errorMessage =
        'El nombre debe contener entre 1 y 50 caracteres.';
      return;
    }

    if (!this.departmentSelected || !this.daySelected || !this.hour) {
      this.errorMessage = 'Seleccione primero la fecha y la hora.';
      return;
    }

    if (
      this.departmentSelected.code === 'administrator' &&
      this.serviceTypeSelected === null
    ) {
      this.errorMessage = 'Seleccione Empresas u Otros.';
      return;
    }

    const dateSelected =
      `${this.daySelected.year}-` +
      `${String(this.daySelected.month + 1).padStart(2, '0')}-` +
      `${String(this.daySelected.day).padStart(2, '0')}`;

    const data = {
      id: null,
      dateTime: `${dateSelected}T${this.hour}:00`,
      nameClient: name,
      serviceType: this.serviceTypeSelected,
      user: {
        department: {
          id: this.departmentSelected.id
        }
      }
    };

    this.isSubmitting = true;
    this.errorMessage = '';

    this.dateService.setClientToDate(data).subscribe({
      next: (response: any) => {
        this.isSubmitting = false;

        if (!response?.id || !response?.dateCode) {
          this.errorMessage =
            'No se ha recibido una confirmación válida de la cita.';
          this.cdr.detectChanges();
          return;
        }

        this.dateCreated = response;
        this.step = 5;
        this.cdr.detectChanges();
      },
      error: (error: any) => {
        this.isSubmitting = false;

        if (error.status === 409) {
          this.loadAvailableDays();
          this.errorMessage =
            'Ese horario acaba de ocuparse. Seleccione otra cita.';
        } else if (error.status === 400) {
          this.errorMessage =
            'Compruebe el nombre, el tipo de trámite y que la fecha sea futura.';
        } else {
          this.errorMessage =
            'No se ha podido reservar la cita. Inténtelo de nuevo.';
        }

        this.cdr.detectChanges();
      }
    });
  }

  resetStep(): void {
    this.goToStart();
  }

  goToStart(): void {
    if (this.isLoadingDates || this.isSubmitting) return;

    this.departmentSelected = null;
    this.serviceTypeSelected = null;
    this.showServiceTypeSelection = false;
    this.daySelected = null;
    this.dates = [];
    this.days = [];
    this.hoursList = [];
    this.hour = '';
    this.nameClient = '';
    this.dateCreated = null;
    this.errorMessage = '';
    this.step = 1;

    this.cdr.detectChanges();
  }
}