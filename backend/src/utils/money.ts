/**
 * @file money.ts
 * @description Exact rupee arithmetic. Ordinary numbers cannot hold every paise value, so sums
 * and differences use Decimal and are turned into numbers only for the response.
 */
import { Prisma } from '@prisma/client';
import { z } from 'zod';

type Value = Prisma.Decimal.Value;

export const money = (value: Value) => new Prisma.Decimal(value);

export const sumMoney = (values: Value[]) =>
  values.reduce<Prisma.Decimal>((total, value) => total.plus(value), money(0));

export const toPaise = (rupees: Value) => money(rupees).times(100).toNumber();

export const fromPaise = (paise: Value) => money(paise).dividedBy(100);

/** Share of a total as a percentage with one decimal place. */
export const percentOf = (part: Value, total: Value) =>
  money(total).greaterThan(0) ? money(part).dividedBy(total).times(100).toDecimalPlaces(1).toNumber() : 0;

/** A rupee amount from a request: above zero, whole paise, and small enough to store. */
export const amountSchema = (message = 'Amount must be more than zero') =>
  z
    .number()
    .positive(message)
    .max(99_999_999, 'Amount is too large')
    .refine((value) => money(value).decimalPlaces() <= 2, 'Amount can have at most two decimal places');
