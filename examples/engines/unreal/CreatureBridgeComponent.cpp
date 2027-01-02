#include "CreatureBridgeComponent.h"

#include "Dom/JsonObject.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "TimerManager.h"

void UCreatureBridgeComponent::BeginPlay()
{
    Super::BeginPlay();
    GetWorld()->GetTimerManager().SetTimer(Timer, this, &UCreatureBridgeComponent::Poll, 2.0f, true);
}

void UCreatureBridgeComponent::EndPlay(const EEndPlayReason::Type Reason)
{
    GetWorld()->GetTimerManager().ClearTimer(Timer);
    Super::EndPlay(Reason);
}

void UCreatureBridgeComponent::Poll()
{
    // A request still under way is left to finish.
    if (bWaiting) return;
    bWaiting = true;
    TSharedRef<IHttpRequest, ESPMode::ThreadSafe> Request = FHttpModule::Get().CreateRequest();
    Request->SetURL(FString::Printf(TEXT("%s/v1/worlds/%s/commands"), *BridgeUrl, *World));
    Request->SetVerb(TEXT("GET"));
    Request->SetHeader(TEXT("Authorization"), TEXT("Bearer ") + Token);
    Request->SetTimeout(10.0f);
    TWeakObjectPtr<UCreatureBridgeComponent> Self(this);
    Request->OnProcessRequestComplete().BindLambda([Self](FHttpRequestPtr, FHttpResponsePtr Response, bool bOk)
    {
        if (!Self.IsValid()) return;
        Self->bWaiting = false;
        if (bOk && Response.IsValid() && Response->GetResponseCode() == 200) Self->Handle(Response->GetContentAsString());
    });
    Request->ProcessRequest();
}

void UCreatureBridgeComponent::Handle(const FString& Body)
{
    TSharedPtr<FJsonObject> Reply;
    const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Body);
    const TArray<TSharedPtr<FJsonValue>>* Commands = nullptr;
    if (!FJsonSerializer::Deserialize(Reader, Reply) || !Reply.IsValid() || !Reply->TryGetArrayField(TEXT("commands"), Commands)) return;
    for (const TSharedPtr<FJsonValue>& Value : *Commands)
    {
        const TSharedPtr<FJsonObject>* Command = nullptr;
        if (!Value->TryGetObject(Command)) continue;
        FString Type, Id;
        (*Command)->TryGetStringField(TEXT("type"), Type);
        (*Command)->TryGetStringField(TEXT("characterId"), Id);
        if (Type == TEXT("show"))
        {
            FString Name, Place;
            (*Command)->TryGetStringField(TEXT("name"), Name);
            (*Command)->TryGetStringField(TEXT("near"), Place);
            OnShown.Broadcast(Id, Name, Place);
        }
        else if (Type == TEXT("say"))
        {
            FString Text;
            (*Command)->TryGetStringField(TEXT("text"), Text);
            OnSaid.Broadcast(Id, Text);
        }
    }
}
