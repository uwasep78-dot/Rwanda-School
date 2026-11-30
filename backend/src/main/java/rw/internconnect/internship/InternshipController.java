package rw.internconnect.internship;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/internships")
public class InternshipController {
    private final InternshipService service;
    public InternshipController(InternshipService service){this.service=service;}
    @GetMapping public List<InternshipDtos.Response> list(){return service.published();}
    @GetMapping("/{id}") public InternshipDtos.Response get(@PathVariable String id){return service.get(id);}
    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasRole('COMPANY_SUPERVISOR')")
    public InternshipDtos.Response create(@Valid @RequestBody InternshipDtos.CreateRequest request,Authentication auth){
        return service.create(request,auth.getName());
    }
}
