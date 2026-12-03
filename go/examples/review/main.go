package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"fmt"
	proximus "github.com/PROXIMUS-RESEARCH-LABS-FOUNDATION/proximus-sdk-payments-web2/go"
	"log"
	"os"
)

//go:embed request.json
var inputJSON []byte

func main() {
	var input proximus.Payment
	if err := json.Unmarshal(inputJSON, &input); err != nil {
		log.Fatal(err)
	}
	a, err := proximus.PaymentAction(input)
	if err != nil {
		log.Fatal(err)
	}
	client, err := proximus.NewClient(proximus.Options{APIKey: os.Getenv("PROXIMUS_API_KEY"), BaseURL: os.Getenv("PROXIMUS_API_URL")})
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()
	review, err := client.Review(context.Background(), a)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(review.Verdict)
}
