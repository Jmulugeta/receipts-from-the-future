package com.receiptsfromthefuture;

import java.math.BigDecimal;

public record ReceiptResult(
        String item,
        BigDecimal price,
        BigDecimal hourlyPay,
        BigDecimal workHours,
        BigDecimal remainingAfterBillsAndPurchase,
        BigDecimal remainingIfWalkedAway,
        String status,
        BigDecimal savingsGoal,
        BigDecimal weeksDelayed,
        String futureYouNote,
        BigDecimal workHoursPerDay,
        BigDecimal workDays,
        BigDecimal currentSavings,
        BigDecimal remainingToGoal,
        BigDecimal remainingToGoalAfterPurchase,
        BigDecimal goalDaysWithoutPurchase,
        BigDecimal goalDaysWithPurchase,
        BigDecimal goalDelayDays
) {}
