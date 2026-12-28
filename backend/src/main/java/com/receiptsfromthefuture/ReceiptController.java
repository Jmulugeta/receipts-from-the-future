package com.receiptsfromthefuture;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/receipt")
public class ReceiptController {
    private final ReceiptCalculator calculator = new ReceiptCalculator();
    private final TradeOffCalculator tradeOffCalculator = new TradeOffCalculator();

    @PostMapping
    public ReceiptResult calculate(@RequestBody ReceiptRequest request) {
        return calculator.calculate(request);
    }

    @PostMapping("/tradeoffs")
    public java.util.List<TradeOffResult> calculateTradeOffs(@RequestBody TradeOffRequest request) {
        return tradeOffCalculator.calculate(request);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidInput(IllegalArgumentException error) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", error.getMessage()));
    }
}
