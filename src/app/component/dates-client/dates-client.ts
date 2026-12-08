import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DepartmentService } from './services/department.service';
import { DateService } from '../date/services/date.service';
import type { ServiceType } from '../date/services/date.service';
import { TABLET_LANGUAGES, TABLET_TRANSLATIONS } from './tablet-translations';
import type { TabletLanguage, TabletTextKey } from './tablet-translations';

@Component({
  selector: 'app-dates-client',
  imports: [FormsModule],
  templateUrl: './dates-client.html',
  styleUrls: ['./dates-client.scss', './tablet-language.scss'],
})
export class DatesClientComponent implements OnInit {
  public readonly languages = TABLET_LANGUAGES;
  public language: TabletLanguage = 'es';
  public departments: any[] = [];
  public step = 1;
  public departmentSelected: any = null;
  public selectedDayISO = '';
  public dates: any[] = [];
  public days: Array<{ date: string }> = [];
  public hoursList: string[] = [];
  public hour = '';
  public nameClient = '';
  public phoneClient = '';
  public dateCreated: any = null;
  public serviceTypeSelected: ServiceType | null = null;
  public showServiceTypeSelection = false;
  public isLoadingDates = false;
  public isSubmitting = false;
  private errorKey: TabletTextKey | null = null;

  constructor(
    private readonly departmentService: DepartmentService,
    private readonly cdr: ChangeDetectorRef,
    private readonly dateService: DateService
  ) {}

  get direction(): 'rtl' | 'ltr' {
    return this.language === 'ar' ? 'rtl' : 'ltr';
  }

  get locale(): string {
    return this.languages.find(item => item.code === this.language)!.locale;
  }

  get errorMessage(): string {
    return this.errorKey ? this.t(this.errorKey) : '';
  }

  get normalizedPhone(): string {
    return this.phoneClient
      .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, digit =>
        String(digit.charCodeAt(0) - (digit <= '\u0669' ? 0x0660 : 0x06f0)))
      .replace(/[ ().\-\u00a0\u202f]/g, '');
  }

  get isPhoneValid(): boolean {
    return this.phoneClient.length <= 40 && /^\+?[0-9]{7,15}$/.test(this.normalizedPhone);
  }

  get serviceTypeLabel(): string {
    const type = this.dateCreated?.serviceType ?? this.serviceTypeSelected;
    return type === 'EMPRESAS' ? this.t('companies') :
      type === 'OTROS' ? this.t('other') : '';
  }

  t(key: TabletTextKey): string {
    return TABLET_TRANSLATIONS[this.language][key];
  }

  setLanguage(language: TabletLanguage): void {
    this.language = language;
    this.cdr.detectChanges();
  }

  departmentName(department: any): string {
    if (department?.code === 'administrator') return this.t('managementDepartment');
    if (department?.code === 'advocacy') return this.t('legalDepartment');
    return department?.name ?? '';
  }

  departmentDescription(department: any): string {
    if (department?.code === 'administrator') return this.t('managementDescription');
    if (department?.code === 'advocacy') return this.t('legalDescription');
    return department?.description ?? '';
  }

  formatDate(dateISO: string, style: 'weekday' | 'short' | 'full' = 'full'): string {
    if (!dateISO) return '';
    const options: Intl.DateTimeFormatOptions = {
      calendar: 'gregory', numberingSystem: 'latn'
    };
    if (style === 'weekday') {
      options.weekday = 'long';
    } else {
      options.day = 'numeric';
      options.month = 'long';
      if (style === 'full') options.year = 'numeric';
    }
    return new Intl.DateTimeFormat(this.locale, options)
      .format(new Date(`${dateISO}T00:00:00`));
  }

  ngOnInit(): void {
    this.departmentService.getDepartments().subscribe({
      next: (response: any) => {
        this.departments = response;
        this.cdr.detectChanges();
      },
      error: () => {
        this.errorKey = 'departmentsError';
        this.cdr.detectChanges();
      }
    });
  }

  selectDepartment(department: any): void {
    if (this.isLoadingDates || this.isSubmitting) return;
    this.goToStart();
    this.departmentSelected = department;
    this.showServiceTypeSelection = department.code === 'administrator';
    if (this.showServiceTypeSelection) {
      this.cdr.detectChanges();
      return;
    }
    this.loadAvailableDays();
  }

  selectServiceType(serviceType: ServiceType): void {
    if (!this.showServiceTypeSelection || this.isLoadingDates || this.isSubmitting) return;
    this.serviceTypeSelected = serviceType;
    this.loadAvailableDays();
  }

  private loadAvailableDays(): void {
    this.isLoadingDates = true;
    this.errorKey = null;
    // Mostrar el paso de días antes de vaciar la selección evita resúmenes obsoletos.
    this.step = 2;
    this.dates = [];
    this.days = [];
    this.selectedDayISO = '';
    this.hoursList = [];
    this.hour = '';
    this.dateCreated = null;

    this.dateService.getDatesDepartment(
      this.departmentSelected.id, this.serviceTypeSelected
    ).subscribe({
      next: (response: any[]) => {
        this.dates = response;
        this.days = [...new Set(
          response.map(item => String(item.dateTime).slice(0, 10))
        )].sort().map(date => ({ date }));
        this.isLoadingDates = false;
        if (this.days.length === 0) this.errorKey = 'noDates';
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingDates = false;
        this.errorKey = 'datesError';
        this.cdr.detectChanges();
      }
    });
  }

  selectDay(date: string): void {
    if (this.isLoadingDates || this.isSubmitting) return;
    this.isLoadingDates = true;
    this.errorKey = null;
    this.dateService.getDatesDepartmentsDate(
      this.departmentSelected.id, `${date}T00:00:00`, this.serviceTypeSelected
    ).subscribe({
      next: (response: any[]) => {
        this.hoursList = [...new Set(
          response.map(item => String(item.dateTime).slice(11, 16))
        )].sort();
        this.selectedDayISO = date;
        this.hour = '';
        this.step = 3;
        this.isLoadingDates = false;
        if (this.hoursList.length === 0) this.errorKey = 'noHours';
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingDates = false;
        this.errorKey = 'hoursError';
        this.cdr.detectChanges();
      }
    });
  }

  selectTime(hour: string): void {
    if (this.isLoadingDates || this.isSubmitting || !this.hoursList.includes(hour)) return;
    this.hour = hour;
    this.errorKey = null;
    this.step = 4;
  }

  createDate(): void {
    if (this.isSubmitting || this.isLoadingDates) return;
    const name = this.nameClient.trim();
    if (name.length === 0 || name.length > 50) {
      this.errorKey = 'invalidName';
      return;
    }
    if (!this.isPhoneValid) {
      this.errorKey = 'invalidPhone';
      return;
    }
    if (!this.departmentSelected || !this.selectedDayISO || !this.hour) {
      this.errorKey = 'missingDate';
      return;
    }
    if (this.departmentSelected.code === 'administrator' && this.serviceTypeSelected === null) {
      this.errorKey = 'missingProcedure';
      return;
    }
    const data = {
      id: null,
      dateTime: `${this.selectedDayISO}T${this.hour}:00`,
      nameClient: name,
      phoneClient: this.normalizedPhone,
      serviceType: this.serviceTypeSelected,
      user: { department: { id: this.departmentSelected.id } }
    };
    this.isSubmitting = true;
    this.errorKey = null;
    this.dateService.setClientToDate(data).subscribe({
      next: (response: any) => {
        this.isSubmitting = false;
        if (!response?.id || !response?.dateCode) {
          this.errorKey = 'invalidConfirmation';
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
          this.errorKey = 'conflict';
        } else {
          this.errorKey = error.status === 400 ? 'invalidBooking' : 'bookingError';
        }
        this.cdr.detectChanges();
      }
    });
  }

  resetStep(): void { this.goToStart(); }

  goToStart(): void {
    if (this.isLoadingDates || this.isSubmitting) return;
    this.departmentSelected = null;
    this.serviceTypeSelected = null;
    this.showServiceTypeSelection = false;
    this.selectedDayISO = '';
    this.dates = [];
    this.days = [];
    this.hoursList = [];
    this.hour = '';
    this.nameClient = '';
    this.phoneClient = '';
    this.dateCreated = null;
    this.errorKey = null;
    this.step = 1;
    this.cdr.detectChanges();
  }
}
