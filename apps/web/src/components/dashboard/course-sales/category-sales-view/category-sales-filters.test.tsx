import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { CategorySalesFilters } from './category-sales-filters';
import type { CategorySalesViewModel } from './use-category-sales-view';

function vmWith(overrides: Partial<CategorySalesViewModel> = {}) {
  return {
    applySearch: jest.fn(),
    clearSearch: jest.fn(),
    courseId: '',
    courses: [],
    debtStatus: '',
    managerId: '',
    managerOptions: [{ id: 'm1', name: 'Aziz' }, { id: 'm2', name: 'Bobur' }],
    searchInput: '',
    setCourseId: jest.fn(),
    setDebtStatus: jest.fn(),
    setManagerId: jest.fn(),
    setSearchInput: jest.fn(),
    setSubTariffId: jest.fn(),
    setTariffId: jest.fn(),
    subTariffId: '',
    subTariffOptions: [],
    tariffId: '',
    tariffOptions: [],
    ...overrides,
  } as unknown as CategorySalesViewModel;
}

describe('CategorySalesFilters', () => {
  it('filters by debt status and by manager', () => {
    const vm = vmWith();

    render(<CategorySalesFilters vm={vm} />);
    fireEvent.change(screen.getByLabelText('Qarzdorlik'), { target: { value: 'debtors' } });
    fireEvent.change(screen.getByLabelText('Menejer'), { target: { value: 'm2' } });

    expect(vm.setDebtStatus).toHaveBeenCalledWith('debtors');
    expect(vm.setManagerId).toHaveBeenCalledWith('m2');
    expect(screen.getByRole('option', { name: "To'liq to'langanlar" })).toBeInTheDocument();
  });

  it('hides the manager filter when the viewer only sees one manager', () => {
    render(<CategorySalesFilters vm={vmWith({ managerOptions: [{ id: 'm1', name: 'Aziz' }] } as Partial<CategorySalesViewModel>)} />);

    expect(screen.queryByLabelText('Menejer')).toBeNull();
    expect(screen.getByLabelText('Qarzdorlik')).toBeInTheDocument();
  });
});
