package com.receiptsfromthefuture;

import java.math.BigDecimal;

public record ReceiptRequest(
        String item,
        BigDecimal price,
        BigDecimal hourlyPay,
        BigDecimal currentBalance,
        BigDecimal billsBeforePayday,
        BigDecimal savingsGoal,
        BigDecimal weeklySavings,
        BigDecimal currentSavings,
        BigDecimal workHoursPerDay
) {
    public ReceiptRequest(String item, BigDecimal price, BigDecimal hourlyPay,
                          BigDecimal currentBalance, BigDecimal billsBeforePayday,
                          BigDecimal savingsGoal, BigDecimal weeklySavings) {
        this(item, price, hourlyPay, currentBalance, billsBeforePayday, savingsGoal, weeklySavings, null, null);
    }
}
